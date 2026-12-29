/** Public reader for the Itonami Mangaka serials. GET and HEAD only. */
import { CLIENT_JS, STYLE, creditsPage, homePage, notFoundPage, readerPage } from './pages.ts';

export interface Env { DB: any; AOZORA_PROFILE?: string; SOURCE_COMMIT?: string }
export interface PageImage { cid: string; w: number; h: number; alt: string }
export interface ChainRecord { environment: string; chainId: number; contract: string; opHash: string; txHash: string; readBackMatches: boolean; recordedAt: string }
export interface ChapterRow {
  id: string; series_id: string; series_title: string; series_logline: string; number: number; title: string; logline: string;
  pages: PageImage[]; content_sha256: string; manifest_cid: string; published_at: string; record: ChainRecord | null;
}
export const CID = /^bafkrei[a-z2-7]{52}$/;
export const CHAPTER_ID = /^[a-z][a-z0-9-]{2,60}$/;
const YATAVERSE = 'https://yataverse.com/ipfs/';
const CSP = "default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' https://itonami.app https://aozora.app";

const parse = (r: any): ChapterRow => ({ ...r, pages: JSON.parse(r.pages_json), record: r.record_json ? JSON.parse(r.record_json) : null });
const send = (body: string, type: string, status = 200, cache = 'public, max-age=60') => new Response(body, {
  status, headers: { 'content-type': type, 'cache-control': cache, 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' },
});
const html = (body: string, status = 200) => send(body, 'text/html; charset=utf-8', status);
const json = (data: unknown, status = 200, cache = 'public, max-age=30') => {
  const r = send(JSON.stringify(data, null, 2), 'application/json; charset=utf-8', status, cache);
  r.headers.set('access-control-allow-origin', '*'); return r;
};

async function chapters(env: Env): Promise<ChapterRow[]> {
  const r = await env.DB.prepare("SELECT * FROM chapter WHERE state='published' ORDER BY number DESC LIMIT 200").all();
  return (r.results ?? []).map(parse);
}
const publicChapter = (c: ChapterRow, origin: string) => ({
  id: c.id, series: c.series_title, number: c.number, title: c.title, logline: c.logline, publishedAt: c.published_at, aiGenerated: true,
  url: `${origin}/c/${c.id}`, contentSha256: c.content_sha256, manifestCid: c.manifest_cid, record: c.record, pages: c.pages.map((p, i) => ({ n: i + 1, ...p, url: `${origin}/p/${c.id}/${i + 1}.webp` })),
});

async function image(env: Env, id: string, n: number, ctx: any, req: Request): Promise<Response> {
  const row = await env.DB.prepare("SELECT pages_json FROM chapter WHERE id=? AND state='published'").bind(id).first();
  const cid = row ? JSON.parse(row.pages_json)[n - 1]?.cid : undefined;
  if (!cid || !CID.test(cid)) return json({ error: 'not-found' }, 404);
  const cache = (globalThis as any).caches?.default, key = new Request(`${new URL(req.url).origin}/_cid/${cid}`);
  const hit = await cache?.match(key);
  if (hit) return hit;
  // Workers accept only "follow" and "manual"; a redirect is then not ok and is refused below.
  const up = await fetch(YATAVERSE + cid, { redirect: 'manual' });
  if (!up.ok) return json({ error: 'picture-unavailable' }, 502, 'no-store');
  const bytes = await up.arrayBuffer();
  const res = new Response(bytes, { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=3600', etag: `"${cid}"`, 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' } });
  if (cache) ctx?.waitUntil?.(cache.put(key, res.clone()));
  return res;
}

/** Healthy means: the last scheduled run ended well and is recent. "stopped" is a deliberate state, not an error. */
export function healthOf(runs: any[], now: number, maxAgeHours = 30) {
  const last = runs[0], ageH = last ? (now - Date.parse(last.started_at)) / 3_600_000 : null;
  const status = !last ? 'no-runs' : last.outcome === 'stopped' ? 'stopped' : last.outcome === 'failed' || last.outcome === 'blocked' ? 'failing' : ageH! > maxAgeHours ? 'stale' : 'ok';
  return { status, lastRunAgeHours: ageH === null ? null : Math.round(ageH * 10) / 10 };
}

export async function handle(req: Request, env: Env, ctx?: any): Promise<Response> {
  const url = new URL(req.url), path = url.pathname;
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method-not-allowed' }, 405);
  if (path === '/style.css') return send(STYLE, 'text/css; charset=utf-8');
  if (path === '/reader.js') return send(CLIENT_JS, 'text/javascript; charset=utf-8');
  if (path === '/') return html(homePage(await chapters(env), url.origin, env.AOZORA_PROFILE ?? ''));
  if (path === '/credits') return html(creditsPage());
  if (path === '/api/chapters') return json({ chapters: (await chapters(env)).map((c) => publicChapter(c, url.origin)) });
  if (path === '/health') {
    const r = await env.DB.prepare('SELECT id, trigger, started_at, finished_at, outcome, chapter_id, detail FROM run ORDER BY started_at DESC LIMIT 20').all();
    const runs = r.results ?? [];
    return json({ service: 'itonami-mangaka', commit: env.SOURCE_COMMIT ?? 'unknown', ...healthOf(runs, Date.now()), runs }, 200, 'no-store');
  }
  const p = /^\/p\/([a-z0-9-]+)\/(\d{1,3})\.webp$/.exec(path);
  if (p) return image(env, p[1]!, Number(p[2]), ctx, req);
  const c = /^\/c\/([a-z0-9-]+)\/?$/.exec(path);
  if (c && CHAPTER_ID.test(c[1]!)) {
    const all = await chapters(env), at = all.findIndex((x) => x.id === c[1]);
    if (at >= 0) return html(readerPage(all[at]!, all[at + 1] ?? null, all[at - 1] ?? null, url.origin, env.AOZORA_PROFILE ?? ''));
  }
  return html(notFoundPage(), 404);
}
export default {
  async fetch(req: Request, env: Env, ctx: any) {
    try { return await handle(req, env, ctx); } catch { return json({ error: 'internal' }, 500, 'no-store'); }
  },
};
