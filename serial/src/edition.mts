/**
 * Puts a published chapter out in another language (AWAI-4883). Runs on the 21mbp host, by hand, apart from the weekly
 * schedule: a chapter never waits for its translation.
 *   node edition.mts check   <chapter id> <tag>    the wording only
 *   node edition.mts review  <chapter id> <tag>    have the wording read by an independent reader and keep the verdict
 *   node edition.mts letter  <chapter id> <tag>    letter and check on gad, bring the pages here
 *   node edition.mts publish <chapter id> <tag>    letter, then store, read back, add the row and record the hash
 *   node edition.mts withdraw <chapter id> <tag>   take it off the site; the original stays
 * It writes no post and never changes the original chapter's pages, row, hash or post.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultLocale, definitionFindings, localeOf, term } from '../../osdk/locales.mts';
import { fontsOf } from './compose.mts';
import { FACES } from './faces.mts';
import { unseenFaces } from './quality.mts';
import { GAD, GAD_DIR, GAD_NODE, P, SSH, altOf, checkedPages, load, log, recordDigest, run, sendProgram, ssh, store, takeLock } from './run.mts';
import { d1, putBytes, q, sha256 } from './store.mts';
import { reviewWording, sourceDigest, translated, translationFindings, type Translation } from './translation.mts';
import type { Bible, Chapter } from './types.mts';

export interface Words { series: { title: string; logline: string }; translation: Translation }
export const subjectOf = (chapterId: string, tag: string) => `${chapterId}-${tag.toLowerCase()}`;

/** The published record of an edition. It names the original by its hash and holds no time of day. */
export function editionManifest(b: Bible, original: { sha256: string }, c: Chapter, w: Words, pages: { cid: string; sha256: string }[], report: any): Buffer {
  const l = localeOf(w.translation.tag);
  return Buffer.from(JSON.stringify({
    schema: 'itonami.mangaka.edition/v1', series: { id: b.seriesId, title: w.series.title }, chapter: { id: c.id, number: c.number, title: c.title, logline: c.logline },
    language: l.tag, translationOf: { language: defaultLocale().tag, contentSha256: original.sha256, wordingSha256: w.translation.sourceSha256 }, aiGenerated: true, aiTranslated: true, reading: 'right-to-left',
    madeWith: { fonts: Object.values(fontsOf(l)).map(([f]) => `${f} (OFL-1.1)`), check: `${FACES.model}@${FACES.revision} (${FACES.license})` },
    pages: pages.map((p, i) => ({ n: i + 1, cid: p.cid, sha256: p.sha256, width: 1600, height: 2262, type: 'image/webp', text: editionAlt(c, i) })),
    pictures: report.pictures,
  }));
}
/** What is said on the page, for readers who cannot see it. Lines are joined with spaces here, unlike in Japanese. */
export const editionAlt = (c: Chapter, i: number) => c.pages[i]!.panels.flatMap((p) => (p.balloons ?? []).map((t) => t.text.replace(/\s+/g, ' '))).join(' ') || (c.pages[i]!.title ? c.title : altOf(c, i));

export function wordsOf(chapterId: string, tag: string): Words {
  const dir = join(P.series, 'translations', tag), n = chapterId.slice(-3);
  if (!existsSync(join(dir, `${n}.json`))) throw new Error(`${chapterId} has no ${tag} translation`);
  return { series: { title: term('series', tag), logline: load<any>(join(dir, 'series.json')).logline }, translation: load<Translation>(join(dir, `${n}.json`)) };
}

async function letter(id: string, tag: string) {
  const c = load<Chapter>(join(P.state, 'chapters', id, 'chapter.json')), w = wordsOf(id, tag), l = localeOf(tag);
  const wrong = [...definitionFindings(), ...(tag === defaultLocale().tag ? ['the default language is published by the schedule'] : []), ...translationFindings(c, w.translation, l)];
  if (wrong.length) throw new Error(`blocked: ${wrong.join('; ')}`);
  const local = join(P.state, 'chapters', id, 'editions', tag), dir = `${GAD_DIR}/jobs/${id}/editions/${tag}`, t = translated(c, w.translation);
  mkdirSync(join(local, 'pages'), { recursive: true }); store(join(local, 'chapter.json'), t);
  await sendProgram(); await ssh(`mkdir -p ${dir}`);
  await run('scp', ['-q', ...SSH, join(local, 'chapter.json'), `${GAD}:${dir}/chapter.json`]);
  const said = await ssh(`cd ${GAD_DIR} && ${GAD_NODE} --experimental-strip-types --no-warnings app/serial/src/edition-studio.mts jobs/${id} ${tag}; echo "exit $?"`, 900_000);
  await run('rsync', ['-a', '--delete', '-e', `ssh ${SSH.join(' ')}`, `${GAD}:${dir}/pages/`, join(local, 'pages/')]);
  await run('scp', ['-q', ...SSH, `${GAD}:${dir}/report.json`, join(local, 'report.json')]);
  const report = load<any>(join(local, 'report.json'));
  report.findings.push(...unseenFaces(report.peopleWithoutAFace, w.translation.looked)); report.passed = !report.findings.length; store(join(local, 'report.json'), report);
  log(`${id} ${tag}: ${report.passed ? 'passed' : `blocked: ${report.findings.join('; ')}`} (${said.trim().split('\n').at(-1)})`);
  return { c, t, w, local, report };
}

async function publish(id: string, tag: string) {
  const { t, w, local, report, c } = await letter(id, tag);
  if (!report.passed) throw new Error('blocked by the page check');
  const db = d1(P.wrangler, P.web), original = (await db.run(`SELECT content_sha256, state FROM chapter WHERE id=${q(id)}`))[0];
  if (original?.state !== 'published') throw new Error('the original chapter is not published');
  if (sha256(readFileSync(join(P.state, 'chapters', id, 'manifest.json'))) !== original.content_sha256 || w.translation.sourceSha256 !== sourceDigest(c)) throw new Error('the original here is not the published one');
  const pages = checkedPages(local, t), manifest = editionManifest(load<Bible>(join(P.series, 'bible.json')), { sha256: original.content_sha256 }, t, w, pages, report), digest = sha256(manifest);
  const row = async () => (await db.run(`SELECT content_sha256, state FROM chapter_edition WHERE chapter_id=${q(id)} AND tag=${q(tag)}`))[0];
  let have = await row();
  if (!have) {
    for (const p of pages) if ((await putBytes(p.bytes)) !== p.cid) throw new Error('unexpected CID');
    const cid = await putBytes(manifest), json = JSON.stringify(pages.map((p, i) => ({ cid: p.cid, w: 1600, h: 2262, alt: editionAlt(t, i) })));
    await db.run(`INSERT INTO chapter_edition (chapter_id, tag, series_title, series_logline, title, logline, pages_json, content_sha256, manifest_cid, published_at) VALUES (${[id, tag, w.series.title, w.series.logline, t.title, t.logline, json, digest, cid, new Date().toISOString()].map(q).join(', ')}) ON CONFLICT DO NOTHING;`);
    have = await row();
  }
  if (have?.state !== 'published') throw new Error('this edition was withdrawn');
  if (have.content_sha256 !== digest) throw new Error('another version of this edition is already published');
  writeFileSync(join(local, 'manifest.json'), manifest);
  const rec = await recordDigest(subjectOf(id, tag), digest, manifest);
  await db.run(`UPDATE chapter_edition SET record_json=${q(JSON.stringify(rec))} WHERE chapter_id=${q(id)} AND tag=${q(tag)} AND content_sha256=${q(digest)};`);
  console.log(JSON.stringify({ published: id, tag, sha256: digest, record: rec }, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const [cmd, id, tag] = process.argv.slice(2);
  if (!['check', 'review', 'letter', 'publish', 'withdraw'].includes(cmd ?? '') || !/^[a-z][a-z0-9-]{2,60}$/.test(id ?? '') || !tag) { console.error('usage: node edition.mts check | review | letter | publish | withdraw <chapter id> <language tag>'); process.exit(2); }
  localeOf(tag);
  if (cmd === 'check') { const f = translationFindings(load<Chapter>(join(P.state, 'chapters', id!, 'chapter.json')), wordsOf(id!, tag).translation, localeOf(tag)); console.log(f.length ? f.join('\n') : 'passed'); process.exit(f.length ? 3 : 0); }
  if (cmd === 'review') {
    // Writes the verdict into the translation file of this checkout, to be committed with it.
    const f = join(P.series, 'translations', tag, `${id!.slice(-3)}.json`), t = load<Translation>(f), { problems, review } = await reviewWording(load<Bible>(join(P.series, 'bible.json')), load<Chapter>(join(P.series, 'chapters', `${id!.slice(-3)}.json`)), t);
    for (const p of problems) console.log(`${p.serious ? 'serious ' : ''}${p.id}: ${p.why} -> ${p.better}`);
    if (review) writeFileSync(f, `${JSON.stringify({ ...t, review }, null, 1)}\n`);
    console.log(review ? 'natural' : 'not accepted'); process.exit(review ? 0 : 3);
  }
  const unlock = takeLock(); if (!unlock) process.exit(4);
  try {
    if (cmd === 'letter') await letter(id!, tag);
    else if (cmd === 'publish') await publish(id!, tag);
    else { await d1(P.wrangler, P.web).run(`UPDATE chapter_edition SET state='withdrawn' WHERE chapter_id=${q(id!)} AND tag=${q(tag)};`); console.log(`withdrawn ${id} ${tag}`); }
  } catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { unlock(); }
}
