/**
 * Runs on gad: letters a finished chapter again in another language. Nothing is drawn: the pictures are the ones the
 * original was printed from, checked by hash.
 *   node edition-studio.mts <job dir> <language tag>
 * <job dir>/editions/<tag>/chapter.json holds the chapter with its translated words. Writes pages/<n>.webp and
 * report.json next to it. A failed check ends with exit code 3 and passed: false.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { localeOf } from '../../osdk/locales.mts';
import { pageHtml, printPages } from './compose.mts';
import { FACES, openFaces } from './faces.mts';
import { editionPageFindings, pageFindings } from './quality.mts';
import type { Bible, Chapter } from './types.mts';

const [jobArg, tag] = process.argv.slice(2), state = '/home/gad/.local/state/itonami-mangaka';
if (!jobArg || !tag) { console.error('usage: node edition-studio.mts <job dir> <language tag>'); process.exit(2); }
const job = resolve(jobArg), dir = join(job, 'editions', tag), locale = localeOf(tag), sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const read = <T,>(f: string): T => JSON.parse(readFileSync(f, 'utf8'));
const b = read<Bible>(join(job, 'bible.json')), original = read<Chapter>(join(job, 'chapter.json')), c = read<Chapter>(join(dir, 'chapter.json')), printed = read<any>(join(job, 'report.json'));
if (printed.passed !== true || printed.chapterId !== c.id) throw new Error('the original chapter has no passed report');
const bare = (x: Chapter) => JSON.stringify(x.pages.map((p) => [p.layout, p.panels.map(({ balloons: _b, sfx: _s, ...q }) => q)]));
if (bare(original) !== bare(c)) throw new Error('the pictures or the panel order differ from the original');
if (sha(readFileSync(join(state, 'faces/model.onnx'))) !== FACES.sha256) throw new Error('unexpected face model');

const press = join(dir, 'press'); rmSync(press, { recursive: true, force: true }); mkdirSync(join(press, 'pictures'), { recursive: true }); mkdirSync(join(dir, 'pages'), { recursive: true });
const find = await openFaces(join(state, 'faces'), join(state, 'tagger')), faces = new Map<string, any>();
for (const u of printed.pictures) {
  const bytes = readFileSync(join(job, u.file)); if (sha(bytes) !== u.sha256) throw new Error(`${u.file} is not the picture of the original`);
  writeFileSync(join(press, u.file), bytes);
  const f = join(job, u.file.replace(/png$/, 'faces.json')); if (!existsSync(f)) writeFileSync(f, JSON.stringify(await find(join(job, u.file)))); faces.set(u.key, read(f));
}
const key = (i: number, n: number) => `${i + 1}-${n + 1}`, picture = (k: string) => printed.pictures.find((u: any) => u.key === k)!.file;
const reports = await printPages(press, join(state, 'fonts'), c.pages.map((p, i) => pageHtml(b, c, i, p.panels.map((_, n) => picture(key(i, n))), locale, p.panels.map((_, n) => faces.get(key(i, n))))));
const wanted = (i: number) => c.pages[i]!.panels.flatMap((q) => [...(q.balloons ?? []), ...(q.sfx ?? [])].map((x) => x.text));
const findings = reports.flatMap((r, i) => [...pageFindings(r, i, c.pages[i]!.panels.length), ...editionPageFindings(r, i, wanted(i), locale)]);
const pages = c.pages.map((_, i) => { const bytes = readFileSync(join(press, `${i + 1}.webp`)); if (bytes.length < 60_000 || bytes.subarray(8, 12).toString() !== 'WEBP') findings.push(`page ${i + 1}: picture file is empty or broken`); writeFileSync(join(dir, 'pages', `${i + 1}.webp`), bytes); return { n: i + 1, bytes: bytes.length, sha256: sha(bytes) }; });
rmSync(press, { recursive: true, force: true });
writeFileSync(join(dir, 'report.json'), JSON.stringify({ schema: 'itonami.mangaka.edition-quality/v1', chapterId: c.id, tag, passed: findings.length === 0, findings, checkedAt: new Date().toISOString(), pages, pictures: printed.pictures.map((u: any) => ({ key: u.key, sha256: u.sha256 })), peopleWithoutAFace: c.pages.flatMap((p, i) => p.panels.flatMap((q, n) => (q.cast.length && !faces.get(key(i, n)).length ? [key(i, n)] : []))), layout: reports }, null, 1));
console.log(JSON.stringify({ passed: findings.length === 0, pages: pages.length, findings }));
process.exit(findings.length ? 3 : 0);
