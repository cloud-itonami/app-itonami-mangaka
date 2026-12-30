/** Public reader for the Itonami Mangaka serials. GET and HEAD only. */
import { DEFINITION, defaultLocale, negotiate, offered, type LocaleDefinition, type MangaLocale } from '../../osdk/locales.mts';
import { CLIENT_JS, STYLE, creditsPage, homePage, notFoundPage, readerPage } from './pages.ts';

export interface Env { DB: any; AOZORA_PROFILE?: string; SOURCE_COMMIT?: string }
export interface PageImage { cid: string; w: number; h: number; alt: string }
export interface ChainRecord { environment: string; chainId: number; contract: string; opHash: string; txHash: string; readBackMatches: boolean; recordedAt: string }
export interface ChapterRow {
  id: string; series_id: string; series_title: string; series_logline: string; number: number; title: string; logline: string;
  pages: PageImage[]; content_sha256: string; manifest_cid: string; published_at: string; record: ChainRecord | null;
}
/** A chapter as one language shows it. `shown` is the language of its pages: the default one while there is no translation. */
export interface ChapterView extends ChapterRow { shown: MangaLocale; languages: MangaLocale[] }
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

interface Book { chapters: ChapterRow[]; editions: Map<string, any>; d: LocaleDefinition }
async function book(env: Env, d: LocaleDefinition): Promise<Book> {
  const [r, e] = await Promise.all([
    env.DB.prepare("SELECT * FROM chapter WHERE state='published' ORDER BY number DESC LIMIT 200").all(),
    // Japanese is read from its own rows, so a fault in the editions can never take the original off the site.
    env.DB.prepare("SELECT * FROM chapter_edition WHERE state='published' LIMIT 1000").all().catch(() => ({ results: [] })),
  ]);
  return { d, chapters: (r.results ?? []).map(parse), editions: new Map((e.results ?? []).map((x: any) => [`${x.chapter_id} ${x.tag}`, x])) };
}
const editionOf = (b: Book, id: string, l: MangaLocale) => b.editions.get(`${id} ${l.tag}`);
const languagesOf = (b: Book, id: string) => offered(b.d).filter((l) => l.tag === b.d.defaultTag || editionOf(b, id, l));
/** The chapter in the first language of the ontology's fallback order that it has. */
function view(b: Book, c: ChapterRow, l: MangaLocale): ChapterView {
  const shown = negotiate(l.tag, b.d).find((x) => languagesOf(b, c.id).includes(x))!, e = shown.tag === b.d.defaultTag ? null : editionOf(b, c.id, shown);
  return { ...c, ...(e ? { ...parse(e), id: c.id, number: c.number } : {}), shown, languages: languagesOf(b, c.id) };
}
const at = (l: MangaLocale, path: string) => (l.path ? `/${l.path}${path}` : path);
const publicChapter = (b: Book, c: ChapterRow, origin: string) => {
  const one = (v: ChapterView) => ({ title: v.title, logline: v.logline, url: origin + at(v.shown, `/c/${c.id}`), contentSha256: v.content_sha256, manifestCid: v.manifest_cid, record: v.record, pages: v.pages.map((p, i) => ({ n: i + 1, ...p, url: origin + at(v.shown, `/p/${c.id}/${i + 1}.webp`) })) });
  const { title, logline, ...rest } = one(view(b, c, defaultLocale(b.d)));
  return { id: c.id, series: c.series_title, number: c.number, title, logline, publishedAt: c.published_at, aiGenerated: true, ...rest, editions: languagesOf(b, c.id).filter((l) => l.tag !== b.d.defaultTag).map((l) => ({ language: l.tag, aiTranslated: true, publishedAt: editionOf(b, c.id, l).published_at, ...one(view(b, c, l)) })) };
};

async function image(env: Env, l: MangaLocale, d: LocaleDefinition, id: string, n: number, ctx: any, req: Request): Promise<Response> {
  // An edition has pictures only while its chapter is published.
  const row = l.tag === d.defaultTag ? await env.DB.prepare("SELECT pages_json FROM chapter WHERE id=? AND state='published'").bind(id).first()
    : await env.DB.prepare("SELECT e.pages_json FROM chapter_edition e JOIN chapter c ON c.id=e.chapter_id WHERE e.chapter_id=? AND e.tag=? AND e.state='published' AND c.state='published'").bind(id, l.tag).first();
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

const PAGE = /^\/(?:$|c\/|p\/|credits$)/;
/** Which language a path asks for. A language that is not offered is sent to the one the ontology falls back to. */
export function route(path: string, d: LocaleDefinition = DEFINITION): { locale: MangaLocale; path: string } | { redirect: string } {
  if (path === '/' || PAGE.test(path)) return { locale: defaultLocale(d), path };
  const m = /^\/([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*)(\/.*)?$/.exec(path), rest = m?.[2] ?? '/';
  const l = m && offered(d).find((x) => x.path === m[1]);
  if (l) return m[2] ? { locale: l, path: rest } : { redirect: `/${l.path}/` };
  if (m && PAGE.test(rest) && isLanguage(m[1]!)) return { redirect: at(negotiate(m[1]!, d)[0]!, rest) };
  return { locale: defaultLocale(d), path };
}
const isLanguage = (t: string) => { try { return new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(t) !== undefined; } catch { return false; } };

export async function handle(req: Request, env: Env, ctx?: any, d: LocaleDefinition = DEFINITION): Promise<Response> {
  const url = new URL(req.url), whole = url.pathname, aozora = env.AOZORA_PROFILE ?? '';
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method-not-allowed' }, 405);
  if (whole === '/style.css') return send(STYLE, 'text/css; charset=utf-8');
  if (whole === '/reader.js') return send(CLIENT_JS, 'text/javascript; charset=utf-8');
  if (whole === '/api/chapters') { const b = await book(env, d); return json({ defaultLanguage: d.defaultTag, languages: offered(d).map((l) => l.tag), chapters: b.chapters.map((c) => publicChapter(b, c, url.origin)) }); }
  if (whole === '/health') {
    const r = await env.DB.prepare('SELECT id, trigger, started_at, finished_at, outcome, chapter_id, detail FROM run ORDER BY started_at DESC LIMIT 20').all();
    const runs = r.results ?? [];
    return json({ service: 'itonami-mangaka', commit: env.SOURCE_COMMIT ?? 'unknown', ...healthOf(runs, Date.now()), runs }, 200, 'no-store');
  }
  const to = route(whole, d);
  if ('redirect' in to) return new Response(null, { status: 302, headers: { location: to.redirect + url.search, 'cache-control': 'public, max-age=60' } });
  const { locale: l, path } = to, site = { l, d, origin: url.origin, aozora };
  if (path === '/') { const b = await book(env, d); return html(homePage(b.chapters.map((c) => view(b, c, l)), site)); }
  if (path === '/credits') return html(creditsPage(site));
  const p = /^\/p\/([a-z0-9-]+)\/(\d{1,3})\.webp$/.exec(path);
  if (p) return image(env, l, d, p[1]!, Number(p[2]), ctx, req);
  const c = /^\/c\/([a-z0-9-]+)\/?$/.exec(path);
  if (c && CHAPTER_ID.test(c[1]!)) {
    const b = await book(env, d), i = b.chapters.findIndex((x) => x.id === c[1]);
    if (i >= 0) return html(readerPage(view(b, b.chapters[i]!, l), b.chapters[i + 1] ?? null, b.chapters[i - 1] ?? null, site));
  }
  return html(notFoundPage(site), 404);
}
export default {
  async fetch(req: Request, env: Env, ctx: any) {
    try { return await handle(req, env, ctx); } catch { return json({ error: 'internal' }, 500, 'no-store'); }
  },
};
