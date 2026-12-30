/**
 * The Mangaka runner on the 21mbp host. launchd calls `tick` every hour; the first chapters come out at launch, then one a week.
 * It takes the next checked chapter: the first four from series/chapters, later ones from the maker's stock (maker.mts).
 *   node run.mts tick [--trigger schedule|manual]   next reviewed script -> draw and check -> publish -> post -> record
 *   node run.mts status | stop [reason] | start | withdraw <chapter id> | profile
 * Every step looks at what already exists before it acts, so a tick after a failure carries on where the last one ended.
 */
import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHECKPOINT } from './comfy.mts';
import { fontsOf } from './compose.mts';
import { d1, putBytes, q, rawCid, sha256, type Db } from './store.mts';
import { MADE_FROM } from './looks.mts';
import { TAGGER } from './tagger.mts';
import type { Bible, Chapter } from './types.mts';

export const ORIGIN = 'https://mangaka.itonami.app', PDS = 'https://pds.yataverse.com', DID = 'did:web:mangaka.pds.yataverse.com';
/** A chapter takes about 25 minutes of gad's GPU, which is otherwise free, and no Murakumo slot. */
export const LAUNCH = 3, HOURS_BETWEEN = 7 * 24 - 1;
const MAX_ROUNDS = 3, WAIT_MS = 100 * 60_000;

export type Step = 'draw' | 'publish' | 'post' | 'record' | 'done';
export interface Active { id: string; step: Step; round: number; startedAt: string; sha256?: string; posting?: string; postUri?: string; note?: string }
export interface State { active: Active | null; lastPublishedAt: string | null; lastNumber?: number; retractVerifiedAt?: string }
export const emptyState = (): State => ({ active: null, lastPublishedAt: null });

/** What this tick should do. A stopped runner does nothing; an unfinished chapter comes before a new one. */
export function decide(s: State, stopped: boolean, now: number, trigger: string): 'stopped' | 'resume' | 'new' | 'idle' {
  if (stopped) return 'stopped';
  if (s.active && s.active.step !== 'done') return 'resume';
  if (trigger === 'manual' || !s.lastPublishedAt || (s.lastNumber ?? 0) < LAUNCH) return 'new';
  return now - Date.parse(s.lastPublishedAt) >= HOURS_BETWEEN * 3_600_000 ? 'new' : 'idle';
}

/** The published record of a chapter. Its bytes are the thing that is hashed, so it holds no time of day. */
export function manifestBytes(b: Bible, c: Chapter, pages: { cid: string; sha256: string }[], report: any): Buffer {
  return Buffer.from(JSON.stringify({
    schema: 'itonami.mangaka.chapter/v1', series: { id: b.seriesId, title: b.title }, chapter: { id: c.id, number: c.number, title: c.title, logline: c.logline },
    aiGenerated: true, reading: 'right-to-left',
    madeWith: { pictures: `${CHECKPOINT} (CreativeML Open RAIL++-M)`, check: `${TAGGER.model}@${TAGGER.revision} (${TAGGER.license})`, fonts: Object.values(fontsOf()).map(([f]) => `${f} (OFL-1.1)`) },
    pages: pages.map((p, i) => ({ n: i + 1, cid: p.cid, sha256: p.sha256, width: 1600, height: 2262, type: 'image/webp', text: altOf(c, i) })),
    pictures: report.pictures.map((p: any) => ({ panel: p.key, seed: p.seed, sha256: p.sha256 })),
  }));
}
export const altOf = (c: Chapter, i: number) => c.pages[i]!.panels.flatMap((p) => (p.balloons ?? []).map((t) => t.text.replaceAll('\n', ''))).join(' ') || (c.pages[i]!.title ? '表紙' : 'せりふのないページ');
export const postText = (b: Bible, c: Chapter) => `漫画「${b.title}」第${c.number}話「${c.title}」を公開しました。\n${c.logline}\n物語・絵・写植はすべて AI が生成したものです。\n${ORIGIN}/c/${c.id}`;

const here = fileURLToPath(new URL('.', import.meta.url)), app = join(here, '..', '..');
const opt = (n: string, d: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1]! : d; };
/** The installed release puts pinned copies of the other repositories beside this one; a checkout can point elsewhere. */
const rel = process.env.MANGAKA_RELEASE ?? join(app, '..');
export const P = { state: process.env.MANGAKA_STATE ?? join(homedir(), '.local/state/itonami-mangaka'), series: join(app, 'serial/series'), web: join(app, 'web/wrangler.jsonc'), pds: join(rel, 'yataverse'), l1: join(rel, 'apex'), west: join(rel, 'west'), wrangler: join(rel, 'tools/node_modules/.bin/wrangler') };
export const GAD = 'gad', GAD_DIR = '/home/gad/.local/state/itonami-mangaka', GAD_NODE = '/opt/itonami-node-v22.23.3/bin/node';
export const stopFile = join(P.state, 'STOP'), stateFile = join(P.state, 'state.json');
export const load = <T,>(f: string): T => JSON.parse(readFileSync(f, 'utf8'));
export const store = (f: string, v: unknown) => { writeFileSync(`${f}.part`, JSON.stringify(v, null, 1)); renameSync(`${f}.part`, f); };
export const log = (s: string) => console.log(`${new Date().toISOString()} ${s}`);
export const run = (cmd: string, args: string[], timeout = 300_000, cwd?: string) => new Promise<string>((ok, no) => execFile(cmd, args, { timeout, cwd, maxBuffer: 1 << 26 }, (e, out, err) => (e ? no(Object.assign(new Error(`${cmd.split('/').pop()} ${args[0]?.split('/').pop()}: ${e.killed ? `no answer in ${timeout / 1000} s. ` : ''}${(err || out || e.message).replace(/Pseudo-terminal.*\n/, '').slice(-400)}`), { code: (e as any).code })) : ok(out))));
export const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20', '-o', 'ConnectionAttempts=6', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=8'];
export const ssh = (cmd: string, timeout?: number) => run('ssh', [...SSH, GAD, cmd], timeout);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const chapterFile = (id: string) => { const own = join(P.state, 'chapters', `${id}.json`), shipped = join(P.series, 'chapters', `${id.slice(-3)}.json`); return existsSync(own) ? own : shipped; };
const picksFile = (id: string) => join(P.series, 'chapters', `${id.slice(-3)}.picks.json`);
export class Blocked extends Error {}
export class Working extends Error {}
export class Waiting extends Error {}

/** The program on gad keeps the folder layout of this repository, because it reads the languages from the ontology too. */
export async function sendProgram() {
  await ssh(`mkdir -p ${GAD_DIR}/app/serial/src ${GAD_DIR}/app/serial/series ${GAD_DIR}/app/osdk`);
  await run('rsync', ['-a', '--delete', '-e', `ssh ${SSH.join(' ')}`, here, `${GAD}:${GAD_DIR}/app/serial/src/`]);
  await run('rsync', ['-a', '-e', `ssh ${SSH.join(' ')}`, join(app, 'osdk/locales.mts'), `${GAD}:${GAD_DIR}/app/osdk/`]);
  await run('rsync', ['-a', '-e', `ssh ${SSH.join(' ')}`, join(P.series, 'looks.json'), `${GAD}:${GAD_DIR}/app/serial/series/`]);
}

/** Panels of which several drawings are wanted, and the drawings that were chosen. */
export interface Order { choose: Record<string, number>; picks: Record<string, number> }
export interface Choice { key: string; attempt: number; file: string }
/** Runs the studio on gad for one chapter and brings the pages and the report here. An order that is already done or under way is not started twice. */
export async function studio(id: string, b: Bible, c: Chapter, o: { round: number; picks?: string; from?: Record<string, number>; order?: Order; ticket?: string }): Promise<{ outcome: 'done' | 'blocked' | 'choose'; detail: string; choices?: Choice[] }> {
  const dir = `${GAD_DIR}/jobs/${id}`, local = join(P.state, 'chapters', id);
  mkdirSync(join(local, 'pages'), { recursive: true });
  store(join(local, 'bible.json'), b); store(join(local, 'chapter.json'), c);
  const same = sha256(readFileSync(join(local, 'chapter.json'))) + sha256(readFileSync(join(local, 'bible.json')));
  const remote = async () => { const t = await ssh(`cat ${dir}/status.json 2>/dev/null; echo; cat ${dir}/chapter.json ${dir}/bible.json 2>/dev/null | wc -c; [ -f ${dir}/chapter.json ] && sha256sum ${dir}/chapter.json ${dir}/bible.json | cut -c1-64 | tr -d '\\n' || true`); const [s, ...r] = [t.slice(0, t.lastIndexOf('}') + 1), t]; const status = s ? JSON.parse(s) : null; return { status, same: r[0]!.trim().endsWith(same) && (!o.ticket || status?.ticket === o.ticket) }; };
  let st = await remote();
  if (!(st.same && (st.status?.outcome === 'done' || (o.ticket && ['blocked', 'choose'].includes(st.status?.outcome))))) {
    await ssh(`mkdir -p ${dir}`);
    if (!(st.same && ['drawing', 'printing'].includes(st.status?.outcome) && await ssh(`kill -0 ${Number(st.status.pid)} && echo up || true`).then((x) => x.includes('up')))) {
      await sendProgram();
      if (o.from) store(join(local, 'from.json'), o.from);
      if (o.order) store(join(local, 'order.json'), o.order);
      const picks = o.picks && existsSync(o.picks) ? o.picks : null;
      await run('rsync', ['-a', '-e', `ssh ${SSH.join(' ')}`, join(local, 'chapter.json'), join(local, 'bible.json'), ...(o.from ? [join(local, 'from.json')] : []), ...(o.order ? [join(local, 'order.json')] : []), ...(picks ? [picks] : []), `${GAD}:${dir}/`]);
      if (picks) await ssh(`mv ${dir}/${id.slice(-3)}.picks.json ${dir}/picks.json`);
      await ssh(`cd ${GAD_DIR} && rm -f ${dir}/status.json && setsid nohup ${GAD_NODE} --experimental-strip-types --no-warnings app/serial/src/studio.mts ${dir} --round ${o.round}${o.ticket ? ` --ticket ${o.ticket}` : ''} > ${dir}/log.txt 2>&1 < /dev/null &`);
      log(`${id}: the studio on gad has started, round ${o.round}`);
    }
    for (const end = Date.now() + WAIT_MS; ; ) {
      await sleep(20_000);
      if (existsSync(stopFile)) throw new Working('stop requested; the drawings made so far are kept');
      st = await remote().catch(() => st);
      if (['done', 'blocked', 'choose', 'failed'].includes(st.status?.outcome)) break;
      if (Date.now() > end) throw new Working(`still drawing: ${st.status?.detail ?? 'no status'}`);
    }
  }
  if (st.status.outcome === 'failed') throw new Error(`studio: ${st.status.detail}`);
  if (st.status.outcome === 'choose') {
    const choices = (st.status.choices as Choice[]).filter((x) => /^pictures\/[\w-]+\.png$/.test(x.file));
    mkdirSync(join(local, 'pictures'), { recursive: true });
    await run('scp', ['-q', ...SSH, ...choices.map((x) => `${GAD}:${dir}/${x.file}`), join(local, 'pictures/')]);
    return { outcome: 'choose', detail: st.status.detail, choices };
  }
  await run('rsync', ['-a', '--delete', '-e', `ssh ${SSH.join(' ')}`, `${GAD}:${dir}/pages/`, join(local, 'pages/')], 300_000).catch((e) => { if (st.status.outcome === 'done') throw e; });
  if (st.status.outcome === 'done') await run('scp', ['-q', ...SSH, `${GAD}:${dir}/report.json`, join(local, 'report.json')]);
  return { outcome: st.status.outcome, detail: st.status.detail };
}

async function draw(a: Active, b: Bible, c: Chapter) {
  // A chapter from the maker was drawn, checked and reviewed before it came into stock.
  if (c.number >= MADE_FROM) { stocked(c.id); return; }
  const r = await studio(a.id, b, c, { round: a.round, picks: picksFile(a.id) });
  if (r.outcome === 'blocked') throw new Blocked(r.detail);
}

/** What the maker signs off: this script, these pages, read as a whole and accepted. */
export interface Made { chapterId: string; chapterSha256: string; pages: string[]; review: { by: string; at: string; accepted: true; notes: string }; rounds: number }
export const madeFile = (id: string) => join(P.state, 'chapters', id, 'made.json');
/** Throws unless the chapter in stock is exactly the one that was accepted. */
export function stocked(id: string): Made {
  const f = madeFile(id); if (!existsSync(f)) throw new Blocked(`${id} was not accepted by the maker`);
  const m = load<Made>(f), dir = join(P.state, 'chapters', id), c = load<Chapter>(chapterFile(id)), pages = checkedPages(dir, c);
  if (m.chapterId !== id || m.review?.accepted !== true || m.chapterSha256 !== sha256(readFileSync(chapterFile(id))) || JSON.stringify(m.pages) !== JSON.stringify(pages.map((p) => p.sha256))) throw new Blocked(`${id} is not the chapter that was accepted`);
  return m;
}
/** Is this chapter checked and ready to be published? */
export function ready(id: string): boolean {
  if (Number(id.slice(-3)) < MADE_FROM) return existsSync(chapterFile(id)) && existsSync(picksFile(id));
  try { stocked(id); return true; } catch { return false; }
}
/** Checked chapters that wait behind the last published one. */
export function stockAfter(seriesId: string, last: number): string[] {
  const out: string[] = []; for (let n = last + 1; ; n++) { const id = `${seriesId}-${String(n).padStart(3, '0')}`; if (!ready(id)) return out; out.push(id); }
}
export const makingFile = join(P.state, 'making.json');

/** The pages in hand are exactly the ones that passed the check. */
export function checkedPages(dir: string, c: Chapter): { bytes: Buffer; cid: string; sha256: string }[] {
  const r = load<any>(join(dir, 'report.json'));
  if (r.passed !== true || r.findings.length || r.chapterId !== c.id || r.pages.length !== c.pages.length) throw new Blocked('no passed quality report for this chapter');
  return r.pages.map((p: any) => { const bytes = readFileSync(join(dir, 'pages', `${p.n}.webp`)), h = sha256(bytes); if (h !== p.sha256) throw new Blocked(`page ${p.n} is not the page that was checked`); return { bytes, cid: rawCid(bytes), sha256: h }; });
}

async function publish(a: Active, b: Bible, c: Chapter, db: Db) {
  const dir = join(P.state, 'chapters', a.id), pages = checkedPages(dir, c), manifest = manifestBytes(b, c, pages, load(join(dir, 'report.json')));
  a.sha256 = sha256(manifest);
  const row = async () => (await db.run(`SELECT content_sha256, state FROM chapter WHERE id=${q(c.id)}`))[0];
  let have = await row();
  if (!have) {
    for (const p of pages) if ((await putBytes(p.bytes)) !== p.cid) throw new Error('unexpected CID');
    const cid = await putBytes(manifest);
    const json = JSON.stringify(pages.map((p, i) => ({ cid: p.cid, w: 1600, h: 2262, alt: altOf(c, i) })));
    await db.run(`INSERT INTO chapter (id, series_id, series_title, series_logline, number, title, logline, pages_json, content_sha256, manifest_cid, published_at) VALUES (${[c.id, b.seriesId, b.title, b.logline, c.number, c.title, c.logline, json, a.sha256, cid, new Date().toISOString()].map(q).join(', ')}) ON CONFLICT DO NOTHING;`);
    have = await row();
  }
  if (have?.state === 'withdrawn') throw new Blocked('this chapter was withdrawn; it is not published again');
  if (have?.content_sha256 !== a.sha256) throw new Blocked('another version of this chapter is already published');
  writeFileSync(join(dir, 'manifest.json'), manifest);
}

/** The chapter page answers, names the chapter, and serves the checked bytes. */
async function readable(c: Chapter, dir: string): Promise<void> {
  const page = await fetch(`${ORIGIN}/c/${c.id}`, { cache: 'no-store' }), text = await page.text();
  if (page.status !== 200 || !text.includes(c.title) || !/AI が制作/.test(text)) throw new Error(`the chapter page is not readable: HTTP ${page.status}`);
  const pages = checkedPages(dir, c);
  for (const n of [1, c.pages.length]) { const r = await fetch(`${ORIGIN}/p/${c.id}/${n}.webp`); if (!r.ok || sha256(new Uint8Array(await r.arrayBuffer())) !== pages[n - 1]!.sha256) throw new Error(`page ${n} is not served as checked`); }
}

export async function findPost(url: string, list: (cursor?: string) => Promise<any>): Promise<string | null> {
  let cursor: string | undefined;
  do { const r = await list(cursor); const hit = (r.records ?? []).find((x: any) => String(x.value?.text ?? '').split(/\s/).includes(url)); if (hit) return hit.uri; cursor = r.cursor; } while (cursor);
  return null;
}
const listPosts = async (cursor?: string) => { const r = await fetch(`${PDS}/xrpc/com.atproto.repo.listRecords?${new URLSearchParams({ repo: DID, collection: 'app.bsky.feed.post', limit: '100', ...(cursor ? { cursor } : {}) })}`, { cache: 'no-store' }); if (!r.ok) throw new Error(`the bot account does not answer: HTTP ${r.status}`); return r.json(); };

async function post(a: Active, b: Bible, c: Chapter, s: State, save: () => void) {
  const url = `${ORIGIN}/c/${c.id}`, dir = join(P.state, 'chapters', a.id);
  await readable(c, dir);
  const already = await findPost(url, listPosts);
  if (already) { a.postUri = already; return; }
  const west = await import(pathToFileURL(join(P.west, 'docs/process-cycle/ontology/owner-gates-policy.mts')).href), { PDS_BOT_ACCOUNTS } = await import(pathToFileURL(join(P.pds, 'pds/src/ontology.mts')).href);
  const bot = PDS_BOT_ACCOUNTS.find((x: any) => x.botLabel === 'mangaka'), text = postText(b, c);
  const verdict = west.evaluateBotActivityPost({
    repo: 'cloud-itonami/app-itonami-mangaka', operation: 'publish-mangaka-chapter', botDid: DID, pdsOrigin: PDS, text, links: [url],
    sourceRefs: [{ kind: 'mangaka-chapter', ref: url, digest: a.sha256 }], milestoneDeltaCount: 1, qualityCheckPassed: load<any>(join(dir, 'report.json')).passed === true, originalCast: true,
    auth: { method: 'account-key-jwt', keystore: 'secure-enclave', host: '21mbp', exported: false, lifetimeSeconds: 60, singleUse: true, publicKeyFingerprint: bot.publicKeyFingerprint },
    consentRecordDigest: west.BOT_MANGAKA_CHAPTER_CONSENT_DIGEST, retractPathVerified: Boolean(s.retractVerifiedAt), personalDataInvolved: false, paidCall: false, auditRecordPlanned: true,
    observedAt: new Date().toISOString(), secretsLogged: false, mutatesPort8788: false,
  });
  appendFileSync(join(P.state, 'audit.jsonl'), JSON.stringify({ at: new Date().toISOString(), action: 'post', chapter: c.id, text, rule: 31, decision: verdict.decision, digest: verdict.digest, reasons: verdict.reasons }) + '\n');
  if (verdict.decision !== 'agent-autonomous-execute') throw new Blocked(`rule 31: ${verdict.reasons.join('; ')}`);
  a.posting = new Date().toISOString(); save();
  // A lost answer is settled by looking at the account again, never by posting again blindly.
  const sent = await run(process.execPath, [join(P.pds, 'scripts/pds-bot-post.mts'), 'post', '--bot', 'mangaka', '--text', text], 300_000).then((o) => JSON.parse(o).uri as string, (e) => e as Error);
  await sleep(3000);
  const uri = await findPost(url, listPosts);
  if (!uri) throw sent instanceof Error ? sent : new Error('the post is not on the account');
  a.postUri = uri;
}

/** Records a digest on the local test chain and reads it back. */
export async function recordDigest(subject: string, digest: string, manifest: Uint8Array) {
  const args = (verb: string) => [join(P.l1, 'scripts/record-content-digest.mts'), verb, '--state-dir', join(P.state, 'l1'), '--subject', subject, '--sha256', digest];
  await run(process.execPath, [...args('record'), '--cid', rawCid(manifest)], 300_000);
  const v = JSON.parse(await run(process.execPath, args('verify'), 300_000));
  if (v.readBack?.matches !== true || v.environment !== 'local-anvil-rehearsal') throw new Error('the chain record does not match the chapter');
  return { environment: v.environment, chainId: v.chainId, contract: v.contractAddress, opHash: v.record.opHash, txHash: v.record.txHash, readBackMatches: true, recordedAt: v.record.recordedAt };
}
async function record(a: Active, c: Chapter, db: Db) {
  const rec = await recordDigest(c.id, a.sha256!, readFileSync(join(P.state, 'chapters', a.id, 'manifest.json')));
  await db.run(`UPDATE chapter SET record_json=${q(JSON.stringify(rec))} WHERE id=${q(c.id)} AND content_sha256=${q(a.sha256!)};`);
}

export interface Run { id: string; trigger: string; started_at: string; finished_at: string; outcome: string; chapter_id: string | null; detail: string }
/** The public health page names the step that failed, not this host's error text. */
export function runRows(rows: Run[]): string {
  const open = (r: Run) => (r.outcome === 'failed' || r.outcome === 'blocked' ? r.detail.split(':')[0]! : r.outcome === 'published' || r.outcome === 'waiting' ? r.detail : '');
  return `INSERT INTO run (id, trigger, started_at, finished_at, outcome, chapter_id, detail) VALUES ${rows.map((r) => `(${[r.id, r.trigger, r.started_at, r.finished_at, r.outcome, r.chapter_id, open(r)].map(q).join(', ')})`).join(', ')} ON CONFLICT DO NOTHING;`;
}

/** One writer at a time on this host: a tick or an edition. Returns how to let go, or null while another one works. */
export function takeLock(name = 'tick.lock'): (() => void) | null {
  mkdirSync(join(P.state, 'chapters'), { recursive: true });
  const lock = join(P.state, name);
  try { writeFileSync(lock, String(process.pid), { flag: 'wx' }); } catch {
    const pid = Number(readFileSync(lock, 'utf8')); let up = false;
    try { up = /(?:run|edition|maker)\.mts/.test(execFileSync('/bin/ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' })); } catch { /* gone */ }
    if (up) { log(`another run is active (pid ${pid})`); return null; }
    writeFileSync(lock, String(process.pid));
  }
  return () => rmSync(lock, { force: true });
}

async function tick(trigger: string): Promise<number> {
  const unlock = takeLock(); if (!unlock) return 0;
  const s: State = existsSync(stateFile) ? load(stateFile) : emptyState(), save = () => store(stateFile, s);
  const b = load<Bible>(join(P.series, 'bible.json')), db = d1(P.wrangler, P.web), startedAt = new Date().toISOString(), what = decide(s, existsSync(stopFile), Date.now(), trigger);
  let outcome: string = what, detail = '', chapterId: string | null = s.active?.id ?? null;
  try {
    if (what === 'stopped') detail = readFileSync(stopFile, 'utf8').trim().slice(0, 200);
    if (what === 'new') {
      const rows = await db.run('SELECT id, number, title, logline FROM chapter ORDER BY number'), number = Math.max(0, ...rows.map((r) => r.number)) + 1, id = `${b.seriesId}-${String(number).padStart(3, '0')}`;
      chapterId = id;
      if (!ready(id)) throw new Waiting(`no checked chapter for ${id}`);
      s.active = { id, step: 'draw', round: 0, startedAt }; save();
    }
    if (what === 'new' || what === 'resume') {
      const a = s.active!, c = load<Chapter>(chapterFile(a.id));
      const steps: [Step, () => Promise<void>][] = [['draw', () => draw(a, b, c)], ['publish', () => publish(a, b, c, db)], ['post', () => post(a, b, c, s, save)], ['record', () => record(a, c, db)]];
      for (const [i, [name, go]] of steps.entries()) if (a.step === name) {
        if (existsSync(stopFile)) throw new Working('stop requested');
        log(`${a.id}: ${name}`); await go(); delete a.note;
        if (name === 'publish') { s.lastPublishedAt = new Date().toISOString(); s.lastNumber = c.number; }
        a.step = steps[i + 1]?.[0] ?? 'done'; save();
      }
      outcome = 'published'; detail = `${a.id} ${a.postUri ?? ''}`.trim();
    }
    // The health page says so when the maker is stuck, long before the stock runs out.
    if (outcome === 'idle' && existsSync(makingFile)) { const m = load<any>(makingFile); if (m.blocked) { outcome = 'blocked'; detail = `production: ${m.id}: ${m.blocked}`.slice(0, 500); } }
  } catch (e) {
    const a = s.active; outcome = e instanceof Blocked ? 'blocked' : e instanceof Working ? 'working' : e instanceof Waiting ? 'waiting' : 'failed'; detail = `${a && a.step !== 'done' ? a.step : 'script'}: ${(e as Error).message}`.slice(0, 500);
    if (a && a.step !== 'done') { a.note = detail; if (e instanceof Blocked && a.step === 'draw' && a.round < MAX_ROUNDS - 1) a.round++; save(); }
  } finally { unlock(); }
  const row: Run = { id: `${startedAt}-${process.pid}`, trigger, started_at: startedAt, finished_at: new Date().toISOString(), outcome, chapter_id: chapterId, detail };
  log(`${outcome} ${detail}`); appendFileSync(join(P.state, 'runs.jsonl'), JSON.stringify(row) + '\n');
  // The last runs go up together, so a row the database missed is there after the next run.
  await db.run(runRows(readFileSync(join(P.state, 'runs.jsonl'), 'utf8').trim().split('\n').slice(-20).map((l) => JSON.parse(l)))).catch((e) => { log(`run rows not stored: ${e.message}`); });
  return outcome === 'failed' || outcome === 'blocked' ? 1 : 0;
}

// The schedule starts this file through the "current" link, so compare the real paths.
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const cmd = process.argv[2], arg = process.argv[3];
  mkdirSync(P.state, { recursive: true });
  if (cmd === 'tick') process.exit(await tick(opt('--trigger', 'manual') === 'schedule' ? 'schedule' : 'manual'));
  else if (cmd === 'stop') { writeFileSync(stopFile, `${arg ?? 'stopped by hand'}\n`); console.log('stopped: no tick will draw, publish or post until "start"'); }
  else if (cmd === 'start') { rmSync(stopFile, { force: true }); console.log('started'); }
  else if (cmd === 'status') console.log(JSON.stringify({ stopped: existsSync(stopFile), ...(existsSync(stateFile) ? load<State>(stateFile) : emptyState()), lastRuns: existsSync(join(P.state, 'runs.jsonl')) ? readFileSync(join(P.state, 'runs.jsonl'), 'utf8').trim().split('\n').slice(-5).map((l) => JSON.parse(l)) : [] }, null, 1));
  else if (cmd === 'withdraw' && /^[a-z][a-z0-9-]{2,60}$/.test(arg ?? '')) {
    // The post goes first, so that no post points at a page that is gone.
    const uri = await findPost(`${ORIGIN}/c/${arg}`, listPosts);
    if (uri) await run(process.execPath, [join(P.pds, 'scripts/pds-bot-post.mts'), 'delete', '--bot', 'mangaka', '--uri', uri]);
    await d1(P.wrangler, P.web).run(`UPDATE chapter SET state='withdrawn' WHERE id=${q(arg!)};`); console.log(`withdrawn ${arg}${uri ? ' and its post' : ''}`);
  } else { console.error('usage: node run.mts tick [--trigger schedule|manual] | status | stop [reason] | start | withdraw <chapter id>'); process.exit(2); }
}
