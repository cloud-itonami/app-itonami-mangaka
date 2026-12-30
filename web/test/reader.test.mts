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

const edition = (n: number) => ({ ...row(n), chapter_id: `sanpun-okure-00${n}`, tag: 'en-US', series_title: 'The Lighthouse', title: `Title ${n}`, logline: 'A story', pages_json: JSON.stringify(Array.from({ length: 8 }, () => ({ cid: cid('c'), w: 1600, h: 2262, alt: 'Hello' }))), content_sha256: 'cd'.repeat(32) });
const both = (rows: any[], eds: any[]) => ({ DB: { prepare: (sql: string) => { let v: string[] = []; const base: any = env(rows).DB.prepare(sql); return {
  bind(...x: string[]) { v = x; base.bind(x[0]!); return this; }, all: async () => (sql.includes('chapter_edition') ? { results: eds } : base.all()),
  first: async () => (sql.includes('chapter_edition') ? (rows.some((r) => r.id === v[0] && r.state === 'published') ? eds.find((e) => e.chapter_id === v[0] && e.tag === v[1]) ?? null : null) : base.first()) }; } } });
test('a chapter has one address per language, a switch to the same chapter, and tells search engines about both', async () => {
  const e = both([row(1), row(2)], [edition(1)]), ja = await (await get('/c/sanpun-okure-001', e)).text(), en = await (await get('/en/c/sanpun-okure-001', e)).text();
  assert.match(ja, /<html lang="ja">/); assert.match(en, /<html lang="en">/); assert.match(ja, /href="\/en\/c\/sanpun-okure-001" lang="en"/); assert.match(en, /href="\/c\/sanpun-okure-001" lang="ja"/);
  for (const t of [ja, en]) { assert.match(t, /hreflang="ja" href="https:\/\/mangaka.itonami.app\/c\/sanpun-okure-001"/); assert.match(t, /rel="alternate" hreflang="en" href="https:\/\/mangaka.itonami.app\/en\/c\//); assert.match(t, /x-default/); assert.match(t, /dir="rtl"/); }
  assert.match(en, /alt="Page 1. Hello"/); assert.match(en, /src="\/en\/p\/sanpun-okure-001\/1.webp"/); assert.match(en, /made by AI/); assert.match(en, /Read right to left/); assert.match(en, new RegExp('cd'.repeat(32)));
  assert.doesNotMatch(en.replace(/<nav class="lang".*?<\/nav>/, ''), /[ぁ-んァ-ヶ一-龯]/); assert.match(ja, /rel="canonical" href="https:\/\/mangaka.itonami.app\/c\/sanpun-okure-001"/);
});
test('a chapter without a translation is shown in Japanese, says so, and is not offered as English', async () => {
  const e = both([row(1), row(2)], [edition(1)]), t = await (await get('/en/c/sanpun-okure-002', e)).text();
  assert.match(t, /not in English yet/); assert.match(t, /src="\/p\/sanpun-okure-002\/1.webp"/); assert.match(t, /rel="canonical" href="https:\/\/mangaka.itonami.app\/c\/sanpun-okure-002"/); assert.doesNotMatch(t, /rel="alternate"/);
  assert.match(await (await get('/en/', e)).text(), /Title 1/); assert.equal((await get('/en/p/sanpun-okure-002/1.webp', e)).status, 404);
});
test('Japanese stays up when the editions cannot be read, and an edition goes down with its chapter', async () => {
  const broken = { DB: { prepare: (sql: string) => (sql.includes('chapter_edition') ? { all: async () => { throw new Error('no such table'); } } : env([row(1)]).DB.prepare(sql)) } };
  assert.equal((await get('/c/sanpun-okure-001', broken)).status, 200);
  const gone = both([row(1, 'withdrawn')], [edition(1)]); assert.equal((await get('/en/c/sanpun-okure-001', gone)).status, 404); assert.equal((await get('/en/p/sanpun-okure-001/1.webp', gone)).status, 404);
});
test('a language that is not offered is sent on; other unknown addresses are not found', async () => {
  const e = both([row(1)], [edition(1)]), where = async (p: string) => { const r = await get(p, e); return `${r.status} ${r.headers.get('location') ?? ''}`.trim(); };
  assert.deepEqual(await Promise.all(['/fr/c/sanpun-okure-001', '/ja/c/sanpun-okure-001', '/en-GB/', '/en', '/xx/', '/abc/def', '/en/nothing'].map(where)), ['302 /en/c/sanpun-okure-001', '302 /c/sanpun-okure-001', '302 /en/', '302 /en/', '404', '404', '404']);
});
