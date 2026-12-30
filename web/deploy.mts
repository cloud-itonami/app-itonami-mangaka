/**
 * Deploys the reader from merged main, with its gate, route rule, rollback and live probes.
 *   node web/deploy.mts --wrangler <bin> --policy <west-manifest docs/process-cycle/ontology> [--audit <dir>] [--check]
 * The first deploy attaches the route mangaka.itonami.app/*, which rule 24 (owner-gates-policy.mts) must approve.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { offered } from '../osdk/locales.mts';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), NAME = 'itonami-mangaka', HOST = 'mangaka.itonami.app', ZONE = 'itonami.app', PATTERN = `${HOST}/*`;
const opt = (n: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined; };
const wrangler = resolve(opt('--wrangler') ?? 'wrangler'), policy = resolve(opt('--policy') ?? ''), audit = resolve(opt('--audit') ?? '.agent-output/deploy');
const config = JSON.parse(readFileSync(join(ROOT, 'web/wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')), account: string = config.account_id;
const env = { ...process.env, CLOUDFLARE_ACCOUNT_ID: account, WRANGLER_HIDE_BANNER: 'true' };
const git = (...a: string[]) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim(), sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const probe = async (url: string) => { const r = await fetch(url, { redirect: 'manual', cache: 'no-store' }).catch(() => null); return { url, status: r?.status ?? 0, type: r?.headers.get('content-type') ?? '' }; };
const fail = (why: string): never => { console.error(`stopped: ${why}`); process.exit(1); };

// 1. Gate: merged main, clean tracked files, tests.
git('fetch', '-q', 'origin', 'main');
const commit = git('rev-parse', 'HEAD');
if (commit !== git('rev-parse', 'origin/main')) fail('HEAD is not origin/main');
if (git('status', '--porcelain', '--untracked-files=no')) fail('tracked files have changes');
execFileSync(process.execPath, ['--test', 'web/test/reader.test.mts', 'serial/test/languages.test.mts'], { cwd: ROOT, stdio: 'ignore' });

// 2. The zone as it is now. The token of this host's Cloudflare sign-in stays in this process.
const token = execFileSync(wrangler, ['auth', 'token'], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').at(-1)!.trim();
const api = async (p: string) => { const j: any = await (await fetch(`https://api.cloudflare.com/client/v4${p}`, { headers: { authorization: `Bearer ${token}` } })).json(); if (!j.success) fail(`Cloudflare did not answer ${p.split('?')[0]}`); return j.result; };
const zone = (await api(`/zones?name=${ZONE}`))[0], routes = ((await api(`/zones/${zone.id}/workers/routes`)) as any[]).map((r) => ({ pattern: r.pattern, script: r.script })).sort((a, b) => a.pattern.localeCompare(b.pattern));
const dns = async (t: string) => (((await (await fetch(`https://cloudflare-dns.com/dns-query?name=${HOST}&type=${t}`, { headers: { accept: 'application/dns-json' } })).json()) as any).Answer ?? []).map((a: any) => a.data).sort();
const records = { host: HOST, A: await dns('A'), AAAA: await dns('AAAA') }, attached = routes.find((r) => r.pattern === PATTERN);
if (attached && attached.script !== NAME) fail(`${PATTERN} belongs to ${attached.script}`);
const before = { at: new Date().toISOString(), old: await probe(`https://${HOST}/`), neighbour: await probe(`https://${ZONE}/`), routes, records };
mkdirSync(audit, { recursive: true });

// 3. Rule 24 decides the route; rule and digest go into the audit record.
let rule24: any = { decision: 'not-needed: the route is already attached' };
if (!attached) {
  const { evaluateDnsRouteCutover } = await import(pathToFileURL(join(policy, 'owner-gates-policy.mts')).href);
  rule24 = evaluateDnsRouteCutover({
    zone: ZONE, zoneInOwnedAccount: zone.account.id === account, zoneInventorySha256: sha(routes), changeKind: 'route-attach', recordType: 'WORKER-ROUTE', ttlSeconds: 300, recordSnapshotSha256: sha(records),
    canaryProbeOnNewRoute: true, probeOnOldRoute: before.old.status > 0, rollbackRestoresSnapshot: true, auditRecordPlanned: true, observedAt: new Date().toISOString(), secretsLogged: false, mutatesPort8788: false,
  });
  if (rule24.decision !== 'agent-autonomous-execute') fail(`rule 24: ${rule24.reasons.join('; ')}`);
}
const versions = () => { try { const o = execFileSync(wrangler, ['deployments', 'list', '--name', NAME, '--json'], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'ignore'] }); return JSON.parse(o.slice(o.indexOf('['))).at(-1)?.versions[0]?.version_id ?? null; } catch { return null; } };
const previous = versions(), rollback = previous ? `wrangler rollback ${previous} --name ${NAME}` : `wrangler delete --name ${NAME} (removes the route; the *.itonami.app name plane answers again)`;
console.log(JSON.stringify({ commit, rule24: rule24.decision, digest: rule24.digest, rollback }, null, 1));
if (process.argv.includes('--check')) process.exit(0);

// 4. Deploy and probe the new route and its neighbours.
execFileSync(wrangler, ['deploy', '--config', 'web/wrangler.jsonc', '--var', `SOURCE_COMMIT:${commit}`], { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'inherit'] });
let live: any = null;
for (let i = 0; i < 20 && live?.commit !== commit; i++) { await new Promise((r) => setTimeout(r, 3000)); live = await fetch(`https://${HOST}/health`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null); }
// A new route reaches the edge locations at different moments: ask again until both answer, for up to a minute.
const settled = async (url: string) => { let r = await probe(url); for (let i = 0; i < 20 && r.status !== 200; i++) { await new Promise((ok) => setTimeout(ok, 3000)); r = await probe(url); } return r; };
const cover = (await fetch(`https://${HOST}/`, { cache: 'no-store' }).then((r) => r.text()).catch(() => '')).match(/\/p\/[a-z0-9-]+\/1\.webp/)?.[0];
const after = { picture: cover ? await settled(`https://${HOST}${cover}`) : null, home: await settled(`https://${HOST}/`), credits: await settled(`https://${HOST}/credits`), languages: await Promise.all(offered().filter((l) => l.path).map((l) => settled(`https://${HOST}/${l.path}/`))), neighbour: await probe(`https://${ZONE}/`), others: await Promise.all(routes.filter((r) => /^[a-z0-9.-]+\/\*$/.test(r.pattern) && r.pattern !== PATTERN).map((r) => probe(`https://${r.pattern.replace('/*', '/')}`))) };
const ok = live?.commit === commit && after.home.status === 200 && after.credits.status === 200 && after.languages.every((r) => r.status === 200) && (!after.picture || after.picture.status === 200) && after.neighbour.status === before.neighbour.status;
writeFileSync(join(audit, `${before.at.replace(/[:.]/g, '-')}.json`), JSON.stringify({ actor: 'agent', commit, before, rule24, previous, current: versions(), rollback, live, after, ok }, null, 1));
console.log(JSON.stringify({ ok, live, after, rollback }, null, 1));
if (!ok) fail(`a live probe failed; roll back with: ${rollback}`);
