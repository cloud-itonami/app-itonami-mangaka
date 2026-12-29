/**
 * Runs on gad: draws, checks, letters and prints one chapter.
 *   node studio.mts <job dir> [--only 2-4,7-1] [--round <n>] [--state <dir>]
 * The job dir holds bible.json, chapter.json and optionally picks.json ({"page-panel": attempt} chosen by a reviewer).
 * Everything already drawn is reused, so the same command resumes after a failure. Writes status.json as it goes,
 * then pages/<n>.webp and report.json. A failed check ends with outcome "blocked" and no finished chapter.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { draw, panelJob } from './comfy.mts';
import { pageHtml, printPages } from './compose.mts';
import { pageFindings, pictureFindings, scriptFindings } from './quality.mts';
import { openTagger, type Tags } from './tagger.mts';
import type { Bible, Chapter } from './types.mts';

const MAX_ATTEMPTS = 5; // per round; a later round draws with new seeds
const [jobArg, ...rest] = process.argv.slice(2);
const opt = (n: string) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
if (!jobArg) { console.error('usage: node studio.mts <job dir> [--only 2-4] [--state <dir>]'); process.exit(2); }
const job = resolve(jobArg), state = opt('--state') ?? '/home/gad/.local/state/itonami-mangaka', only = opt('--only')?.split(','), first = Math.max(0, Number(opt('--round') ?? 0) || 0) * MAX_ATTEMPTS;
const read = <T,>(f: string): T => JSON.parse(readFileSync(join(job, f), 'utf8'));
const save = (f: string, v: unknown) => { writeFileSync(join(job, `${f}.part`), JSON.stringify(v, null, 1)); renameSync(join(job, `${f}.part`), join(job, f)); };
const status = (outcome: string, detail: string, more: object = {}) => { save('status.json', { outcome, detail, pid: process.pid, at: new Date().toISOString(), ...more }); console.log(outcome, detail); };

// One studio at a time: the GPU draws one picture at a time.
const lock = join(state, 'studio.pid');
if (existsSync(lock)) {
  const pid = Number(readFileSync(lock, 'utf8'));
  let alive = false; try { process.kill(pid, 0); alive = readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('studio.mts'); } catch { /* gone */ }
  if (alive) { console.error(`another studio run is active (pid ${pid})`); process.exit(4); }
}
writeFileSync(lock, String(process.pid));
process.on('exit', () => rmSync(lock, { force: true }));

try {
  const b = read<Bible>('bible.json'), c = read<Chapter>('chapter.json'), picks: Record<string, number> = existsSync(join(job, 'picks.json')) ? read('picks.json') : {};
  const wrong = scriptFindings(b, c);
  if (wrong.length) { status('blocked', wrong.join('; '), { findings: wrong }); process.exit(3); }
  mkdirSync(join(job, 'pictures'), { recursive: true }); mkdirSync(join(job, 'pages'), { recursive: true });
  const look = await openTagger(join(state, 'tagger')), total = c.pages.reduce((n, p) => n + p.panels.length, 0);
  const used: { key: string; file: string; attempt: number; seed: number; sha256: string; reviewed: boolean; findings: string[] }[] = [], blocked: string[] = [];
  for (const [pi, page] of c.pages.entries()) for (const [i, panel] of page.panels.entries()) {
    const key = `${pi + 1}-${i + 1}`, pinned = picks[key];
    if (only && !only.includes(key)) continue;
    let done = false, last: string[] = [];
    // Drawings from earlier rounds come first: a panel that already passed is never drawn again.
    for (let a = pinned ?? 0; a < (pinned === undefined ? first + MAX_ATTEMPTS : pinned + 1); a++) {
      const j = panelJob(b, c, pi, i, a);
      // The name covers prompt and seed: a changed script is drawn again, an unchanged one never is.
      const id = createHash('sha256').update(JSON.stringify(j)).digest('hex').slice(0, 10), file = `pictures/${key}-a${a}-${id}.png`, path = join(job, file);
      const r = await draw('http://127.0.0.1:8188', j, path);
      const tagFile = path.replace(/png$/, 'json');
      if (!existsSync(tagFile)) writeFileSync(tagFile, JSON.stringify(await look(path)));
      last = pictureFindings(panel, JSON.parse(readFileSync(tagFile, 'utf8')) as Tags);
      if (!last.length || pinned !== undefined) {
        used.push({ key, file, attempt: a, seed: j.seed, sha256: createHash('sha256').update(readFileSync(path)).digest('hex'), reviewed: pinned !== undefined, findings: last });
        status('drawing', `${used.length}/${total} ${key} a${a} ${r.ms} ms${last.length ? ` (${last.join(', ')})` : ''}`); done = true; break;
      }
      console.log(key, `a${a}`, 'refused:', last.join(', '));
    }
    if (!done) blocked.push(`page ${pi + 1} panel ${i + 1}: ${last.join(', ')} after ${MAX_ATTEMPTS} drawings`);
  }
  if (only) { status('partial', `${used.length} panels`, { used }); process.exit(0); }
  if (blocked.length) { status('blocked', blocked.join('; '), { findings: blocked }); process.exit(3); }

  status('printing', `${c.pages.length} pages`);
  const press = join(job, 'press'); rmSync(press, { recursive: true, force: true }); mkdirSync(join(press, 'pictures'), { recursive: true });
  for (const u of used) writeFileSync(join(press, u.file), readFileSync(join(job, u.file)));
  const htmls = c.pages.map((p, pi) => pageHtml(b, c, pi, p.panels.map((_, i) => used.find((u) => u.key === `${pi + 1}-${i + 1}`)!.file)));
  const reports = await printPages(press, join(state, 'fonts'), htmls);
  const findings = reports.flatMap((r, i) => pageFindings(r, i, c.pages[i]!.panels.length));
  const pages = c.pages.map((_, i) => {
    const bytes = readFileSync(join(press, `${i + 1}.webp`));
    if (bytes.length < 60_000 || bytes.subarray(8, 12).toString() !== 'WEBP') findings.push(`page ${i + 1}: picture file is empty or broken`);
    writeFileSync(join(job, 'pages', `${i + 1}.webp`), bytes);
    return { n: i + 1, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  });
  if (new Set(pages.map((p) => p.sha256)).size !== pages.length) findings.push('two pages are the same');
  rmSync(press, { recursive: true, force: true });
  const report = { schema: 'itonami.mangaka.quality/v1', chapterId: c.id, passed: findings.length === 0, findings, checkedAt: new Date().toISOString(), pages, pictures: used, layout: reports };
  save('report.json', report);
  status(report.passed ? 'done' : 'blocked', report.passed ? `${pages.length} pages` : findings.join('; '), { findings });
  process.exit(report.passed ? 0 : 3);
} catch (e) { status('failed', String((e as Error).message ?? e).slice(0, 400)); process.exit(1); }
