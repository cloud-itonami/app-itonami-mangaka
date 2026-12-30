import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { DEFINITION, definitionFindings, defaultLocale, localeOf, negotiate, offered } from '../../osdk/locales.mts';
import { answerOf } from '../src/claude.mts';
import { pageHtml } from '../src/compose.mts';
import { editionAlt, editionManifest, subjectOf, wordsOf } from '../src/edition.mts';
import { editionPageFindings, unseenFaces } from '../src/quality.mts';
import { factsIn, linesOf, translated, translationFindings, wordingDigest, type Translation } from '../src/translation.mts';
import type { Bible, Chapter } from '../src/types.mts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), at = (p: string) => JSON.parse(readFileSync(new URL(`../series/${p}`, import.meta.url), 'utf8'));
const b: Bible = at('bible.json'), one: Chapter = at('chapters/001.json'), en = localeOf('en-US'), t: Translation = at('translations/en-US/001.json');

test('the definition of the languages is sound, and a broken one is refused', () => {
  assert.deepEqual(definitionFindings(), []);
  assert.match(definitionFindings({ ...DEFINITION, defaultTag: 'xx' }).join(), /default language is not defined/);
  assert.match(definitionFindings({ ...DEFINITION, fallbackOrder: ['fr-FR'] }).join(), /unknown language/);
  assert.match(definitionFindings({ ...DEFINITION, locales: DEFINITION.locales.map((l) => ({ ...l, ui: { ...l.ui, latest: 'x {bad}' } })) }).join(), /text latest/);
  assert.deepEqual(['fr', 'en-GB', 'ja'].map((x) => negotiate(x).map((l) => l.tag)), [['en-US', 'ja-JP'], ['en-US', 'ja-JP'], ['ja-JP', 'en-US']]);
});
test('every translation in the repository is complete, reviewed and true to the plot facts', () => {
  for (const l of offered().filter((x) => x !== defaultLocale())) for (const f of readdirSync(new URL(`../series/translations/${l.tag}`, import.meta.url)).filter((x) => /^\d{3}\.json$/.test(x))) assert.deepEqual(translationFindings(at(`chapters/${f}`), at(`translations/${l.tag}/${f}`), l), [], f);
});
test('a translation is held back for a missing line, another language, a lost fact, a wrong name or wording nobody reviewed', () => {
  const bad = (f: (x: Translation) => void) => { const x = structuredClone(t); f(x); return translationFindings(one, x, en).join(' | '); };
  assert.match(bad((x) => { delete x.lines['2-3-b0']; }), /2-3-b0: not translated/);
  assert.match(bad((x) => { x.lines['2-2-b0'] = '...There. なおった'; }), /another language: なおった/);
  assert.match(bad((x) => { x.lines['2-1-b1'] = 'Sunset, 17:45'; }), /十七時四十二分 is lost/);
  assert.match(bad((x) => { x.lines['2-3-b0'] = "Tsumiki, it's closing time."; }), /but not Tsumugi/);
  assert.match(bad((x) => { x.lines['9-4-b0'] = 'Nine seconds left!'; }), /十秒 is lost/);
  assert.equal(bad((x) => { x.lines['4-3-s0'] = 'CREAK'; }), 'no independent review of this wording');
  const changed = structuredClone(one); changed.title = '別の題'; assert.match(translationFindings(changed, t, en).join(), /has changed since/);
  assert.equal(t.review!.textSha256, wordingDigest(t)); assert.equal(factsIn('十七時四十五分。\nいつも通り、\n三分おくれだ').length, 2);
});
test('a translated chapter keeps the pictures, the panels and the reading order', () => {
  const c = translated(one, t), bare = (x: Chapter) => x.pages.map((p) => [p.layout, p.panels.map((q) => [q.shot, q.cast, q.fx])]);
  assert.deepEqual(bare(c), bare(one)); assert.deepEqual(linesOf(c).map((l) => l.id), linesOf(one).map((l) => l.id)); assert.ok(!/[ぁ-ん一-龯]/.test(linesOf(c).map((l) => l.text).join('')));
});
test('pages are set the way the ontology says for each language', () => {
  const ja = pageHtml(b, one, 0, ['x']), html = pageHtml(b, translated(one, t), 0, ['x'], en, [[]]);
  assert.match(ja, /<html lang="ja-JP">/); assert.match(ja, /ShipporiAntiqueB1/); assert.ok(!ja.includes('ComicNeue') && !ja.includes('class="note"') && ja.includes('"note":""'));
  assert.match(html, /<html lang="en-US">/); assert.match(html, /ComicNeue-Bold/); assert.match(html, /"horizontal":true/); assert.match(html, /Read right to left/);
});
test('a page is held back for text on a face, a missing line, Japanese left over or text outside its panel', () => {
  const q = { panel: 0, kind: 'speech', text: 'HELLO\nTHERE', x: 40, y: 40, w: 90, h: 60, inPanel: 1 }, check = (r: object, wanted = ['Hello there']) => editionPageFindings({ balloons: [q], faces: [], ...r }, 0, wanted, en).join();
  assert.equal(check({}), ''); assert.match(check({}, ['Hello there', 'Bye']), /line missing: Bye/); assert.match(check({ balloons: [{ ...q, text: 'こんにちは' }] }, []), /another language/);
  assert.match(check({ faces: [{ panel: 0, covered: 0.2, by: ['HELLO'] }] }), /covers 20% of a face/); assert.match(check({ balloons: [{ ...q, inPanel: 0.5 }] }), /leaves its panel/); assert.match(check({ faces: undefined }), /faces were not measured/); assert.equal(unseenFaces(['3-1', '5-1'], { '5-1': 'seen from behind' }).length, 1); assert.match(check({ balloons: [{ ...q, x: -5 }] }), /off the page/);
});
test('an edition has its own record, which names the original by its hash', () => {
  const w = wordsOf(one.id, 'en-US'), c = translated(one, t), m = JSON.parse(String(editionManifest(b, { sha256: 'orig' }, c, w, c.pages.map(() => ({ cid: 'c', sha256: 's' })), { pictures: [] })));
  assert.equal(m.translationOf.contentSha256, 'orig'); assert.equal(m.aiTranslated, true); assert.equal(m.language, 'en-US'); assert.match(m.pages[2].text, /always lights up three minutes late/); assert.equal(subjectOf(one.id, 'en-US'), 'sanpun-okure-001-en-us'); assert.ok(editionAlt(c, 0).length > 3);
});
test('changing only the ontology changes what the site offers', () => {
  // The same reader, run on a copy of the repository in which nothing but osdk/locales.mts is different.
  const offers = (edit: (s: string) => string) => {
    const dir = mkdtempSync(join(tmpdir(), 'mangaka-locales-')); for (const d of ['web/src', 'osdk/locales.mts']) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
    const f = join(dir, 'osdk/locales.mts'), before = readFileSync(f, 'utf8'), after = edit(before); writeFileSync(f, after); writeFileSync(join(dir, 'ask.mts'), `
      import { handle } from './web/src/index.ts';
      const pages = JSON.stringify([{ cid: 'bafkrei' + 'a'.repeat(52), w: 1, h: 1, alt: 'x' }]), row = { id: 'sanpun-okure-001', series_title: 'JA', series_logline: 'l', number: 1, title: 'JA-TITLE', logline: 'l', pages_json: pages, content_sha256: 'h', published_at: '2026-12-29T10:00:00Z' };
      const env = { DB: { prepare: (q) => ({ all: async () => ({ results: q.includes('chapter_edition') ? [{ ...row, chapter_id: row.id, tag: 'en-US', title: 'EN-TITLE' }] : [row] }) }) } };
      const get = async (p) => { const r = await handle(new Request('https://x' + p), env); return { status: r.status, to: r.headers.get('location'), text: await r.text() }; };
      const ja = await get('/c/sanpun-okure-001'), en = await get('/en/c/sanpun-okure-001'), fr = await get('/fr/c/sanpun-okure-001'), api = JSON.parse((await get('/api/chapters')).text);
      console.log(JSON.stringify({ switch: (ja.text.match(/<nav class="lang".*?<\\/nav>/) ?? [''])[0].replace(/<[^>]+>/g, ' ').trim(), en: en.to ?? (en.text.includes('EN-TITLE') ? 'english' : 'other'), fr: fr.to, api: api.languages, editions: api.chapters[0].editions.length }));`);
    return JSON.parse(execFileSync(process.execPath, ['--no-warnings', join(dir, 'ask.mts')], { encoding: 'utf8' }));
  };
  assert.deepEqual(offers((s) => s), { switch: '日本語  English', en: 'english', fr: '/en/c/sanpun-okure-001', api: ['ja-JP', 'en-US'], editions: 1 });
  assert.deepEqual(offers((s) => s.replace("path: 'en', offered: true", "path: 'en', offered: false")), { switch: '', en: '/c/sanpun-okure-001', fr: '/c/sanpun-okure-001', api: ['ja-JP'], editions: 0 });
  assert.equal(offers((s) => s.replace("fallbackOrder: ['en-US', 'ja-JP']", "fallbackOrder: ['ja-JP', 'en-US']")).fr, '/c/sanpun-okure-001');
  assert.equal(offers((s) => s.replace("name: 'English'", "name: 'Anglais'")).switch, '日本語  Anglais');
});
test('Claude is used only through the subscription, and an answer that would cost more is refused', () => {
  const init = '{"type":"system","subtype":"init","apiKeySource":"none"}', ok = '{"type":"result","structured_output":{"a":1}}', limit = (o: object) => JSON.stringify({ type: 'rate_limit_event', rate_limit_info: o });
  assert.deepEqual(answerOf([init, limit({ status: 'allowed', isUsingOverage: false }), ok].join('\n')), { a: 1 });
  assert.throws(() => answerOf([init, limit({ status: 'allowed', isUsingOverage: true }), ok].join('\n')), /billed/); assert.throws(() => answerOf([init.replace('none', 'ANTHROPIC_API_KEY'), ok].join('\n')), /API key/);
  assert.throws(() => answerOf(init), /no answer/); assert.throws(() => answerOf('{"type":"result","is_error":true,"result":"x"}'), /no usable answer/);
});
