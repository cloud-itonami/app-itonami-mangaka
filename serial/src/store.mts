/** Where published things live: Yataverse for bytes (by content), D1 for the reader's rows. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

export const sha256 = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
/** CIDv1, raw codec, sha2-256: the name of these exact bytes. */
export function rawCid(bytes: Uint8Array): string {
  const all = Buffer.concat([Buffer.from([1, 0x55, 0x12, 0x20]), createHash('sha256').update(bytes).digest()]);
  let out = '', acc = 0, n = 0;
  for (const x of all) { acc = (acc << 8) | x; n += 8; while (n >= 5) { n -= 5; out += B32[(acc >> n) & 31]; acc &= (1 << n) - 1; } }
  return `b${out}${n ? B32[(acc << (5 - n)) & 31] : ''}`;
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The write token of this host. It is read when needed and never printed. */
function writeToken(): string {
  const t = (process.env.YATAVERSE_WRITE_TOKEN ?? readFileSync(join(homedir(), '.config/yataverse/auth'), 'utf8').split('\n')[0]!).replace(/^Bearer\s+/i, '').trim();
  if (!t) throw new Error('no Yataverse write token on this host');
  return t;
}
/** Stores bytes and reads them back. Bytes that are already there are not sent again. */
export async function putBytes(bytes: Uint8Array): Promise<string> {
  const cid = rawCid(bytes), url = `https://yataverse.com/ipfs/${cid}`;
  const there = async (ms = 30_000) => { const r = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(ms) }); return r.ok && sha256(new Uint8Array(await r.arrayBuffer())) === sha256(bytes); };
  // Asking for bytes that are not there takes the gateway 16 s; writing the same bytes twice is harmless.
  if (await there(5000).catch(() => false)) return cid;
  for (let a = 0; ; a++) {
    const r = await fetch(url, { method: 'PUT', redirect: 'error', headers: { authorization: `Bearer ${writeToken()}`, 'content-type': 'application/vnd.ipld.raw' }, body: Buffer.from(bytes), signal: AbortSignal.timeout(60_000) });
    if (r.ok) break;
    if (a >= 4 || ![408, 429, 500, 502, 503, 504].includes(r.status)) throw new Error(`Yataverse refused a write: HTTP ${r.status}`);
    await pause(3000 * (a + 1));
  }
  await pause(1100); // the zone allows 10 writes per 10 s
  for (let a = 0; a < 5; a++) { if (await there().catch(() => false)) return cid; await pause(1500); }
  throw new Error(`Yataverse did not return ${cid} after the write`);
}

export const q = (v: string | number | null) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replaceAll("'", "''")}'`);
export interface Db { run(sql: string): Promise<any[]> }
/** D1 through Wrangler and this host's Cloudflare sign-in. Starting Wrangler alone can take minutes on a busy host. */
export function d1(wrangler: string, config: string, timeout = 300_000): Db {
  return { run: async (sql) => {
    const dir = mkdtempSync(join(tmpdir(), 'mangaka-sql-')), file = join(dir, 'q.sql');
    try {
      // --file reports only counts, so reads go through --command.
      const read = /^\s*select/i.test(sql); writeFileSync(file, sql);
      const args = ['d1', 'execute', 'itonami-mangaka', '--remote', '--config', config, '--json', '-y', ...(read ? ['--command', sql] : ['--file', file])];
      const once = () => new Promise<string>((ok, no) => execFile(wrangler, args, { timeout, maxBuffer: 1 << 24 }, (e, so, se) => (e ? no(new Error(`D1: ${e.killed ? `no answer in ${timeout / 1000} s` : (se || so || e.message).slice(-300)}`)) : ok(so))));
      // Every statement of the runner can be repeated without a second effect.
      const out = await once().catch(once);
      return JSON.parse(out.slice(out.indexOf('[')))[0]?.results ?? [];
    } finally { rmSync(dir, { recursive: true, force: true }); }
  } };
}
