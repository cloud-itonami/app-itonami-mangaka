/** Runs inside the browser container on gad (Node 22, no network): prints /job/<n>.html to /job/<n>.webp and <n>.json. */
import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
const [W, H] = [1600, 2262];
const shell = '/ms-playwright/' + readdirSync('/ms-playwright').find((d) => d.startsWith('chromium_headless_shell-')) + '/chrome-linux/headless_shell';
const p = spawn(shell, ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', `--window-size=${W},${H}`, '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const stop = setTimeout(() => { console.error('print timed out'); p.kill('SIGKILL'); process.exit(3); }, 240_000);
const origin: string = await new Promise((ok) => { let s = ''; p.stderr.on('data', (d) => { s += d; const m = /ws:\/\/([^/]+)\//.exec(s); if (m) ok(m[1]!); }); });
const page = ((await (await fetch(`http://${origin}/json/list`)).json()) as any[]).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }));
let seq = 0; const wait = new Map<number, (m: any) => void>();
ws.addEventListener('message', (e) => { const m = JSON.parse(String(e.data)); wait.get(m.id)?.(m); wait.delete(m.id); });
const call = (method: string, params: object = {}) => new Promise<any>((ok, no) => { const id = ++seq; wait.set(id, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params })); });
await call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
for (const f of readdirSync('/job').filter((x) => /^\d+\.html$/.test(x)).sort()) {
  const n = f.replace('.html', '');
  await call('Page.navigate', { url: `file:///job/${f}` });
  let report = '';
  for (let i = 0; i < 300 && !report; i++) {
    await new Promise((r) => setTimeout(r, 100));
    const r = await call('Runtime.evaluate', { expression: `location.pathname==='/job/${f}'&&document.getElementById('report')?.textContent||''`, returnByValue: true }).catch(() => null);
    report = r?.result?.value ?? '';
  }
  if (!report) report = '{"error":"the page did not finish"}';
  const shot = await call('Page.captureScreenshot', { format: 'webp', quality: 86, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } });
  writeFileSync(`/job/${n}.webp`, Buffer.from(shot.data, 'base64')); writeFileSync(`/job/${n}.json`, report);
}
clearTimeout(stop); p.kill(); process.exit(0);
