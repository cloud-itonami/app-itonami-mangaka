/**
 * Runs on gad: draws, checks, letters and prints one chapter.
 *   node studio.mts <job dir> [--only 2-4,7-1] [--round <n>] [--state <dir>] [--ticket <hash of the order>]
 * The job dir holds bible.json, chapter.json and optionally picks.json ({"page-panel": attempt} chosen by a reviewer).
 * from.json ({"page-panel": attempt}) says which drawings a reviewer has refused: the panel starts at that attempt.
 * order.json ({"choose": {"page-panel": n}, "picks": {"page-panel": attempt}}) asks for n drawings of a panel to choose from:
 * the run then ends with outcome "choose" and the files, and goes on when the choice comes back as a pick.
 * Everything already drawn is reused, so the same command resumes after a failure. Writes status.json as it goes,
 * then pages/<n>.webp and report.json. A failed check ends with outcome "blocked" and no finished chapter.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { draw, panelJob } from './comfy.mts';
import { pageHtml, printPages } from './compose.mts';
import { defaultLocale } from '../../osdk/locales.mts';
import { FACES, openFaces } from './faces.mts';
import { MADE_FROM } from './looks.mts';
import { editionPageFindings, lookFindings, missingThings, pageFindings, pictureFindings, scriptFindings, seenThings } from './quality.mts';
import { openTagger, vocabulary, type Tags } from './tagger.mts';
import type { Bible, Chapter } from './types.mts';

const MAX_ATTEMPTS = 5; // per round; a later round draws with new seeds
const ENOUGH = 3; // drawings to try for a thing the tagger does not see; then the reviewer decides on the best one
const [jobArg, ...rest] = process.argv.slice(2);
const opt = (n: string) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
if (!jobArg) { console.error('usage: node studio.mts <job dir> [--only 2-4] [--state <dir>]'); process.exit(2); }
const job = resolve(jobArg), state = opt('--state') ?? '/home/gad/.local/state/itonami-mangaka', only = opt('--only')?.split(','), first = Math.max(0, Number(opt('--round') ?? 0) || 0) * MAX_ATTEMPTS;
const read = <T,>(f: string): T => JSON.parse(readFileSync(join(job, f), 'utf8'));
const save = (f: string, v: unknown) => { writeFileSync(join(job, `${f}.part`), JSON.stringify(v, null, 1)); renameSync(join(job, `${f}.part`), join(job, f)); };
const status = (outcome: string, detail: string, more: object = {}) => { save('status.json', { outcome, detail, pid: process.pid, ticket: opt('--ticket') ?? null, at: new Date().toISOString(), ...more }); console.log(outcome, detail); };

// One studio at a time: the GPU draws one picture at a time.
const lock = join(state, 'studio.pid');
if (existsSync(lock)) {
  const pid = Number(readFileSync(lock, 'utf8'));
  let alive = false; try { process.kill(pid, 0); alive = readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('studio.mts'); } catch { /* gone */ }
  if (alive) { console.error(`another studio run is active (pid ${pid})`); process.exit(4); }
}
writeFileSync(lock, String(process.pid));
let started = false;
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(s, () => process.exit(1));
process.on('exit', () => { rmSync(lock, { force: true }); if (started) try { execFileSync('systemctl', ['stop', 'comfyui']); } catch { /* it stays up */ } });
const COMFY = 'http://127.0.0.1:8188', up = () => fetch(`${COMFY}/system_stats`, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false);
/** The painter is started only when something has to be drawn, and put back to rest if this run woke it. */
async function painter() {
  if (await up()) return;
  const free = () => Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))![1]) / 1048576;
  // Other work on gad goes first: wait up to 40 minutes for room.
  for (let i = 0; free() < 16; i++) { if (i >= 80) throw new Error(`gad has ${free().toFixed(0)} GiB of memory free; drawing needs 16`); if (i === 0) status('drawing', `waiting for memory: ${free().toFixed(0)} of 16 GiB free`); await new Promise((r) => setTimeout(r, 30_000)); }
  execFileSync('systemctl', ['start', 'comfyui']); started = true;
  for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 3000)); if (await up()) return; }
  throw new Error('ComfyUI does not answer');
}

try {
  const b = read<Bible>('bible.json'), c = read<Chapter>('chapter.json'), order: { choose?: Record<string, number>; picks?: Record<string, number> } = existsSync(join(job, 'order.json')) ? read('order.json') : {}, picks: Record<string, number> = order.picks ?? (existsSync(join(job, 'picks.json')) ? read('picks.json') : {}), from: Record<string, number> = existsSync(join(job, 'from.json')) ? read('from.json') : {}, made = c.number >= MADE_FROM;
  const wrong = scriptFindings(b, c);
  if (wrong.length) { status('blocked', wrong.join('; '), { findings: wrong }); process.exit(3); }
  mkdirSync(join(job, 'pictures'), { recursive: true }); mkdirSync(join(job, 'pages'), { recursive: true });
  const look = await openTagger(join(state, 'tagger')), known = vocabulary(join(state, 'tagger')), total = c.pages.reduce((n, p) => n + p.panels.length, 0);
  const used: { key: string; file: string; attempt: number; seed: number; sha256: string; reviewed: boolean; findings: string[] }[] = [], blocked: string[] = [], choices: { key: string; attempt: number; file: string }[] = [];
  for (const [pi, page] of c.pages.entries()) for (const [i, panel] of page.panels.entries()) {
    const key = `${pi + 1}-${i + 1}`, pinned = picks[key];
    if (only && !only.includes(key)) continue;
    let done = false, last: string[] = [], best: { a: number; seen: number; missing: string[]; seed: number; file: string } | undefined;
    const use = (file: string, a: number, seed: number, findings: string[]) => { used.push({ key, file, attempt: a, seed, sha256: createHash('sha256').update(readFileSync(join(job, file))).digest('hex'), reviewed: pinned !== undefined, findings }); done = true; };
    // Drawings from earlier rounds come first: a panel that already passed is never drawn again.
    const start = pinned ?? from[key] ?? 0, wanted = pinned === undefined ? order.choose?.[key] ?? 0 : 0, mine: typeof choices = [];
    for (let a = start; a < (pinned === undefined ? start + first + Math.max(MAX_ATTEMPTS, wanted ? wanted + 2 : 0) : pinned + 1); a++) {
      const j = panelJob(b, c, pi, i, a);
      // The name covers prompt and seed: a changed script is drawn again, an unchanged one never is.
      const id = createHash('sha256').update(JSON.stringify(j)).digest('hex').slice(0, 10), file = `pictures/${key}-a${a}-${id}.png`, path = join(job, file);
      // When memory runs short gad stops the painter first. Then wait for room and draw the same picture again.
      let r: Awaited<ReturnType<typeof draw>> | undefined;
      for (let t = 0; !r; t++) {
        if (!existsSync(path)) await painter();
        try { r = await draw(COMFY, j, path); } catch (e) { if (t >= 3 || await up()) throw e; console.log(key, `a${a}`, 'the painter was stopped; once more'); }
      }
      const tagFile = path.replace(/png$/, 'json');
      if (!existsSync(tagFile)) writeFileSync(tagFile, JSON.stringify(await look(path)));
      const tags = JSON.parse(readFileSync(tagFile, 'utf8')) as Tags;
      const missing = made ? missingThings(panel, tags, known) : [];
      last = [...pictureFindings(panel, tags), ...(made ? lookFindings(panel, tags) : [])];
      if (wanted) {
        if (last.length) console.log(key, `a${a}`, 'refused:', last.join(', ')); else mine.push({ key, attempt: a, file });
        status('drawing', `${used.length}/${total} ${key} a${a}: ${mine.length} of ${wanted} to choose from`);
        if (mine.length < wanted) continue; break;
      }
      // The tagger misses many things that are plainly there (a pier scored 0), so a missing thing asks for a few more drawings but never blocks.
      if (!last.length && missing.length) { const seen = seenThings(panel, tags); if (!best || missing.length < best.missing.length || (missing.length === best.missing.length && seen > best.seen)) best = { a, seen, missing, seed: j.seed, file }; }
      if (best && pinned === undefined && (last.length || missing.length) && a >= start + ENOUGH - 1) { use(best.file, best.a, best.seed, best.missing); status('drawing', `${used.length}/${total} ${key} a${best.a} for the reviewer (${best.missing.join(', ')})`); break; }
      last.push(...missing);
      if (!last.length || pinned !== undefined) {
        use(file, a, j.seed, last);
        status('drawing', `${used.length}/${total} ${key} a${a} ${r.ms} ms${last.length ? ` (${last.join(', ')})` : ''}`); break;
      }
      console.log(key, `a${a}`, 'refused:', last.join(', '));
    }
    if (mine.length) { choices.push(...mine); done = true; }
    if (!done) blocked.push(`page ${pi + 1} panel ${i + 1}: ${last.join(', ')} after ${MAX_ATTEMPTS} drawings`);
  }
  if (only) { status('partial', `${used.length} panels`, { used }); process.exit(0); }
  if (blocked.length) { status('blocked', blocked.join('; '), { findings: blocked }); process.exit(3); }

  if (choices.length) { status('choose', `${choices.length} drawings to choose from`, { choices }); process.exit(0); }
  status('printing', `${c.pages.length} pages`);
  const press = join(job, 'press'); rmSync(press, { recursive: true, force: true }); mkdirSync(join(press, 'pictures'), { recursive: true });
  for (const u of used) writeFileSync(join(press, u.file), readFileSync(join(job, u.file)));
  // From the fixed looks on, text is placed clear of the faces and the page is measured for it.
  const faces = new Map<string, any>();
  if (made) {
    if (createHash('sha256').update(readFileSync(join(state, 'faces/model.onnx'))).digest('hex') !== FACES.sha256) throw new Error('unexpected face model');
    const find = await openFaces(join(state, 'faces'), join(state, 'tagger'));
    for (const u of used) { const f = join(job, u.file.replace(/png$/, 'faces.json')); if (!existsSync(f)) writeFileSync(f, JSON.stringify(await find(join(job, u.file)))); faces.set(u.key, JSON.parse(readFileSync(f, 'utf8'))); }
  }
  const htmls = c.pages.map((p, pi) => pageHtml(b, c, pi, p.panels.map((_, i) => used.find((u) => u.key === `${pi + 1}-${i + 1}`)!.file), defaultLocale(), made ? p.panels.map((_, i) => faces.get(`${pi + 1}-${i + 1}`)) : undefined, made));
  const reports = await printPages(press, join(state, 'fonts'), htmls);
  const wanted = (i: number) => c.pages[i]!.panels.flatMap((q) => [...(q.balloons ?? []), ...(q.sfx ?? [])].map((x) => x.text));
  const findings = reports.flatMap((r, i) => [...pageFindings(r, i, c.pages[i]!.panels.length), ...(made ? editionPageFindings(r, i, wanted(i), defaultLocale()) : [])]);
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
