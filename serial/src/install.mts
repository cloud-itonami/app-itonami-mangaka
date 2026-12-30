/**
 * Installs the runner on the 21mbp host from merged main and schedules it with launchd.
 *   node serial/src/install.mts install   packs pinned copies, points "current" at them, loads the hourly job
 *   node serial/src/install.mts rollback  points "current" back at the release before
 *   node serial/src/install.mts remove    unloads the job; state, chapters and releases stay
 */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LABEL = 'network.awai.mangaka.tick', MINUTE = 17;
const HOME = homedir(), ROOT = join(HOME, '.local/share/itonami-mangaka'), CURRENT = join(ROOT, 'current'), STATE = join(HOME, '.local/state/itonami-mangaka');
const PLIST = join(HOME, 'Library/LaunchAgents', `${LABEL}.plist`), ACCOUNT = '4da88288dc30d9ee257f319d3c33ecf0', WRANGLER = '4.177.0';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function plist(node: string): string {
  const str = (s: string) => `<string>${esc(s)}</string>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key>${str(LABEL)}
<key>ProgramArguments</key><array>${[node, join(CURRENT, 'mangaka/serial/src/run.mts'), 'tick', '--trigger', 'schedule'].map(str).join('')}</array>
<key>StartCalendarInterval</key><dict><key>Minute</key><integer>${MINUTE}</integer></dict>
<key>EnvironmentVariables</key><dict><key>PATH</key>${str('/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin')}<key>CLOUDFLARE_ACCOUNT_ID</key>${str(ACCOUNT)}</dict>
<key>ProcessType</key>${str('Standard')}
<key>StandardOutPath</key>${str(join(STATE, 'tick.log'))}<key>StandardErrorPath</key>${str(join(STATE, 'tick.log'))}
</dict></plist>
`;
}
const sh = (cmd: string, args: string[], cwd?: string) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 }).trim();
const point = (to: string) => { const t = `${CURRENT}.new`; rmSync(t, { force: true }); symlinkSync(to, t); renameSync(t, CURRENT); };
const domain = `gui/${process.getuid?.()}`;
const unload = () => { try { execFileSync('launchctl', ['bootout', `${domain}/${LABEL}`], { stdio: 'ignore' }); } catch { /* not loaded */ } };

function pack(repo: string, paths: string[], to: string): string {
  sh('git', ['-C', repo, 'fetch', '-q', 'origin', 'main']);
  const commit = sh('git', ['-C', repo, 'rev-parse', 'origin/main']);
  mkdirSync(to, { recursive: true });
  const tar = execFileSync('git', ['-C', repo, 'archive', commit, ...paths], { maxBuffer: 1 << 28 });
  execFileSync('tar', ['x', '-C', to], { input: tar });
  return commit;
}
function install() {
  const G = join(HOME, 'github'), self = fileURLToPath(new URL('../..', import.meta.url)), at = new Date().toISOString().replace(/[-:]|\..*/g, ''), tmp = join(ROOT, 'releases', `.${at}`), dir = join(ROOT, 'releases', at);
  mkdirSync(tmp, { recursive: true }); mkdirSync(STATE, { recursive: true });
  const commits = {
    mangaka: pack(self, ['serial', 'web', 'osdk/locales.mts'], join(tmp, 'mangaka')),
    yataverse: pack(join(G, 'network-awai/app-itonami-yataverse'), ['scripts', 'pds', 'src', 'ops', 'package.json'], join(tmp, 'yataverse')),
    apex: pack(join(G, 'network-awai/network-awai-apex'), ['scripts', 'ontology', 'contracts'], join(tmp, 'apex')),
    west: pack(join(G, 'com-junkawasaki/west-manifest'), ['docs/process-cycle/ontology'], join(tmp, 'west')),
  };
  // The posting script needs only the two noble packages, at the versions its own repository pins.
  const pinned = JSON.parse(readFileSync(join(tmp, 'yataverse/package.json'), 'utf8')).dependencies;
  writeFileSync(join(tmp, 'yataverse/package.json'), '{"private":true,"type":"module"}\n');
  sh('pnpm', ['add', '--ignore-scripts', '--ignore-workspace', ...['@noble/curves', '@noble/hashes'].map((n) => `${n}@${pinned[n]}`)], join(tmp, 'yataverse'));
  mkdirSync(join(tmp, 'tools')); writeFileSync(join(tmp, 'tools/package.json'), '{"private":true}\n');
  sh('pnpm', ['add', '--ignore-scripts', '--ignore-workspace', `wrangler@${WRANGLER}`], join(tmp, 'tools'));
  writeFileSync(join(tmp, 'release.json'), JSON.stringify({ at, commits }, null, 1));
  // Load every module the runner needs before anything points at this release.
  const node = '/opt/homebrew/bin/node';
  sh(node, [join(tmp, 'mangaka/serial/src/run.mts'), 'status']);
  sh(node, ['-e', `import(${JSON.stringify(pathToFileURL(join(tmp, 'mangaka/serial/src/edition.mts')).href)})`]);
  sh(node, ['-e', `Promise.all(${JSON.stringify([join(tmp, 'west/docs/process-cycle/ontology/owner-gates-policy.mts'), join(tmp, 'yataverse/scripts/pds-bot-post.mts'), join(tmp, 'apex/scripts/record-content-digest.mts')].map((f) => pathToFileURL(f).href))}.map((f) => import(f))).then(([w]) => { if (!w.BOT_MANGAKA_CHAPTER_CONSENT_DIGEST) process.exit(1); })`]);
  renameSync(tmp, dir);
  if (existsSync(CURRENT)) writeFileSync(join(ROOT, 'previous'), readlinkSync(CURRENT));
  point(dir);
  writeFileSync(PLIST, plist(node)); unload(); sh('launchctl', ['bootstrap', domain, PLIST]);
  console.log(JSON.stringify({ installed: dir, commits, schedule: `every hour at minute ${MINUTE}` }, null, 1));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cmd = process.argv[2];
  if (cmd === 'install') install();
  else if (cmd === 'rollback') { const p = readFileSync(join(ROOT, 'previous'), 'utf8').trim(); if (!lstatSync(p).isDirectory()) throw new Error('no earlier release'); point(p); console.log(`current -> ${p}`); }
  else if (cmd === 'remove') { unload(); rmSync(PLIST, { force: true }); console.log('the schedule is removed; state and releases stay'); }
  else { console.error('usage: node serial/src/install.mts install | rollback | remove'); process.exit(2); }
}
