import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handle, healthOf } from '../src/index.ts';

const cid = (c: string) => 'bafkrei' + c.repeat(52);
const row = (n: number, state = 'published') => ({
  id: `sanpun-okure-00${n}`, series_id: 's', series_title: '三分おくれの灯台', series_logline: '<b>x</b>', number: n, title: `題${n}`, logline: 'あらすじ',
  pages_json: JSON.stringify(Array.from({ length: 8 }, () => ({ cid: cid('a'), w: 1600, h: 2262, alt: 'せりふ' }))), content_sha256: 'ab'.repeat(32), manifest_cid: cid('b'),
  published_at: '2026-12-29T10:00:00Z', state, record_json: null,
});
const env = (rows: any[], runs: any[] = []) => ({ DB: { prepare: (sql: string) => {
  let id = ''; const live = () => rows.filter((r) => r.state === 'published').sort((a, b) => b.number - a.number);
  return { bind(x: string) { id = x; return this; }, all: async () => ({ results: sql.includes('FROM run') ? runs : live() }), first: async () => live().find((r) => r.id === id) ?? null };
} } });
const get = (p: string, e: any, init?: RequestInit) => handle(new Request('https://mangaka.itonami.app' + p, init), e);

test('home and reader say the work is AI-made and escape text', async () => {
  for (const p of ['/', '/c/sanpun-okure-001']) {
    const r = await get(p, env([row(1), row(2)])), t = await r.text();
    assert.equal(r.status, 200); assert.match(t, /AI が制作/); assert.doesNotMatch(t, /<b>x<\/b>/);
  }
});
test('the reader shows every page once, right to left, and links to the next chapter', async () => {
  const t = await (await get('/c/sanpun-okure-001', env([row(1), row(2)]))).text();
  assert.equal([...t.matchAll(/data-n="\d+" ?>/g)].length, 9); assert.match(t, /dir="rtl"/); assert.match(t, /href="\/c\/sanpun-okure-002"/);
});
test('a withdrawn chapter and its pictures are gone', async () => {
  const e = env([row(1, 'withdrawn')]);
  assert.equal((await get('/c/sanpun-okure-001', e)).status, 404); assert.equal((await get('/p/sanpun-okure-001/1.webp', e)).status, 404);
});
test('pictures are served only for pages of a published chapter', async () => {
  assert.equal((await get('/p/sanpun-okure-001/9.webp', env([row(1)]))).status, 404); assert.equal((await get('/p/x/1.webp', env([row(1)]))).status, 404);
});
test('a picture is fetched the way Workers allow, and an upstream redirect is refused', async () => {
  const real = globalThis.fetch, seen: any[] = [], up = (r: Response) => { globalThis.fetch = (async (_u: any, o: any) => { seen.push(o?.redirect); return r; }) as any; };
  try {
    up(new Response('picture')); const ok = await get('/p/sanpun-okure-001/1.webp', env([row(1)])); assert.equal(ok.status, 200); assert.equal(ok.headers.get('content-type'), 'image/webp');
    up(new Response(null, { status: 302, headers: { location: 'https://example.com/' } })); assert.equal((await get('/p/sanpun-okure-001/1.webp', env([row(1)]))).status, 502);
  } finally { globalThis.fetch = real; }
  assert.ok(seen.length === 2 && seen.every((x) => x === undefined || x === 'follow' || x === 'manual'));
});
test('writes are refused', async () => { assert.equal((await get('/', env([]), { method: 'POST' })).status, 405); });
test('health tells stopped, failing and stale apart', () => {
  const now = Date.parse('2026-12-29T12:00:00Z'), run = (outcome: string, h: number) => [{ outcome, started_at: new Date(now - h * 3.6e6).toISOString() }];
  assert.deepEqual([healthOf([], now), healthOf(run('published', 1), now), healthOf(run('idle', 40), now), healthOf(run('blocked', 1), now), healthOf(run('stopped', 1), now)].map((x) => x.status), ['no-runs', 'ok', 'stale', 'failing', 'stopped']);
});
