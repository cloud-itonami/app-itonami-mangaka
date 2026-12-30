import { localeOf, negotiate, offered, say, type LocaleDefinition, type MangaLocale } from '../../osdk/locales.mts';
import type { ChapterRow, ChapterView } from './index.ts';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** The language a page is shown in, and where it is. */
export interface Site { l: MangaLocale; d: LocaleDefinition; origin: string; aozora: string }
const to = (l: MangaLocale, path: string) => (l.path ? `/${l.path}${path}` : path);
const lang = (l: MangaLocale) => l.tag.split('-')[0]!;
const day = (l: MangaLocale, iso: string) => { const d = new Date(Date.parse(iso) + 9 * 3_600_000); return say(l, 'date', { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), monthName: new Intl.DateTimeFormat(l.tag, { month: 'long', timeZone: 'UTC' }).format(d) }); };

/** The switch leads to the same page in every offered language. */
const languageSwitch = (s: Site, path: string) => { const all = offered(s.d); return all.length < 2 ? '' : `<nav class="lang" aria-label="${esc(say(s.l, 'switchLabel'))}">${all.map((x) => (x.tag === s.l.tag ? `<b lang="${lang(x)}" aria-current="true">${esc(x.name)}</b>` : `<a href="${esc(to(x, path))}" lang="${lang(x)}" hreflang="${lang(x)}">${esc(x.name)}</a>`)).join('')}</nav>`; };
/** `has`: the languages this page exists in. Search engines are told about those only. */
const shell = (s: Site, o: { title: string; description: string; body: string; cls: string; image?: string; path?: string; has?: MangaLocale[]; canonical?: MangaLocale; script?: boolean }) => `<!doctype html><html lang="${lang(s.l)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(o.title)}</title><meta name="description" content="${esc(o.description)}">
<meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.description)}"><meta property="og:locale" content="${s.l.tag.replace('-', '_')}">${o.image ? `<meta property="og:image" content="${esc(o.image)}"><meta name="twitter:card" content="summary_large_image">` : ''}${o.path ? `<link rel="canonical" href="${esc(s.origin + to(o.canonical ?? s.l, o.path))}">${(o.has ?? []).length > 1 ? `${o.has!.map((x) => `<link rel="alternate" hreflang="${lang(x)}" href="${esc(s.origin + to(x, o.path!))}">`).join('')}<link rel="alternate" hreflang="x-default" href="${esc(s.origin + to(localeOf(s.d.defaultTag, s.d), o.path))}">` : ''}` : ''}
<meta name="theme-color" content="#111"><link rel="stylesheet" href="/style.css"></head><body class="${o.cls}"${o.script ? ` data-end="${esc(say(s.l, 'finished'))}"` : ''}>${o.body}${o.script ? '<script src="/reader.js" defer></script>' : ''}</body></html>`;

const footer = (s: Site) => `<footer><p>${esc(say(s.l, 'aiNotice'))}</p><nav><a href="${to(s.l, '/credits')}">${esc(say(s.l, 'credits'))}</a>${s.aozora ? `<a href="${esc(s.aozora)}">${esc(say(s.l, 'bot'))}</a>` : ''}<a href="https://itonami.app/">Itonami</a></nav></footer>`;
/** Marks words that are in another language than the page around them. */
const foreign = (s: Site, c: ChapterView) => (c.shown.tag === s.l.tag ? '' : ` lang="${lang(c.shown)}"`);
const number = (s: Site, n: number) => say(s.l, 'chapterNumber', { n });

export function homePage(all: ChapterView[], s: Site): string {
  const first = all.at(-1), latest = all[0], t = (k: Parameters<typeof say>[1], v = {}) => esc(say(s.l, k, v));
  // The names of the series in this language, from any chapter that has them.
  const own = all.find((c) => c.shown.tag === s.l.tag) ?? latest, link = (c: ChapterView) => esc(to(s.l, `/c/${c.id}`)), picture = (c: ChapterView, n: number) => esc(to(c.shown, `/p/${c.id}/${n}.webp`));
  const body = !latest || !first || !own ? `${languageSwitch(s, '/')}<main class="empty"><h1>Mangaka</h1><p>${t('preparing')}</p></main>${footer(s)}` : `${languageSwitch(s, '/')}<main>
<section class="hero"><a class="cover" href="${link(first)}"><img src="${picture(first, 1)}" width="1600" height="2262" alt="${t('cover', { title: own.series_title })}"></a>
<div class="intro"><p class="by">${t('byline')} <span>${t('aiMade')}</span></p><h1>${esc(own.series_title)}</h1><p class="lead">${esc(own.series_logline)}</p>${say(s.l, 'readingNote') ? `<p class="rtl">← ${t('readsRightToLeft')}</p>` : ''}
<p class="actions"><a class="go" href="${link(first)}">${t('readFirst')}</a>${latest.id !== first.id ? `<a href="${link(latest)}">${t('latest', { n: latest.number })}</a>` : ''}</p></div></section>
<section class="list"><h2>${t('chapters')}</h2><ol>${all.map((c) => `<li><a href="${link(c)}"><img loading="lazy" src="${picture(c, Math.min(2, c.pages.length))}" width="1600" height="2262" alt=""><div><b>${esc(number(s, c.number))} <span${foreign(s, c)}>${esc(c.title)}</span></b><p${foreign(s, c)}>${esc(c.logline)}</p>${c.shown.tag === s.l.tag ? '' : `<p>${t('notTranslated')}</p>`}<time datetime="${esc(c.published_at)}">${esc(day(s.l, c.published_at))}・${t('pages', { n: c.pages.length })}</time></div></a></li>`).join('')}</ol></section></main>${footer(s)}`;
  return shell(s, { title: own ? `${own.series_title} | Mangaka` : 'Mangaka', description: own?.series_logline ?? say(s.l, 'siteDescription'), body, cls: 'home', image: first ? s.origin + to(first.shown, `/p/${first.id}/1.webp`) : undefined, path: '/', has: offered(s.d) });
}

export function readerPage(c: ChapterView, prev: ChapterRow | null, next: ChapterRow | null, s: Site): string {
  const t = (k: Parameters<typeof say>[1], v = {}) => esc(say(s.l, k, v)), path = `/c/${c.id}`, other = c.shown.tag !== s.l.tag;
  const img = (i: number) => { const p = c.pages[i]!; return `<img ${i > 2 ? 'loading="lazy" ' : ''}src="${esc(to(c.shown, `/p/${c.id}/${i + 1}.webp`))}" width="${p.w}" height="${p.h}"${foreign(s, c)} alt="${esc(say(c.shown, 'pageAlt', { n: i + 1, text: p.alt }))}" data-n="${i + 1}">`; };
  const spreads = [`<div class="spread one">${img(0)}</div>`];
  for (let i = 1; i < c.pages.length; i += 2) spreads.push(`<div class="spread${i + 1 < c.pages.length ? '' : ' one'}">${img(i)}${i + 1 < c.pages.length ? img(i + 1) : ''}</div>`);
  const r = c.record, note = other ? `<p class="untranslated" role="status">${t('notTranslated')}</p>` : '';
  const end = `<section class="fin" data-n="${c.pages.length + 1}"><div><p class="by">${t('chapterEnd', { n: c.number })}</p><h2${foreign(s, c)}>${esc(c.title)}</h2>${next ? `<a class="go" href="${esc(to(s.l, `/c/${next.id}`))}">${t('nextChapter', { n: next.number })}</a>` : `<p>${t('waitNext')}</p>`}
<p class="links">${prev ? `<a href="${esc(to(s.l, `/c/${prev.id}`))}">${t('previousChapter')}</a>` : ''}<a href="${to(s.l, '/')}">${t('allChapters')}</a>${s.aozora ? `<a href="${esc(s.aozora)}">${t('follow')}</a>` : ''}</p>
<p class="ai">${t('aiNotice')}</p><details><summary>${t('record')}</summary><dl><dt>${t('hash')}</dt><dd>${esc(c.content_sha256)}</dd><dt>${t('chain')}</dt><dd>${r ? t('chainValue', { environment: r.environment, chainId: r.chainId, result: say(s.l, r.readBackMatches ? 'match' : 'mismatch') }) : t('notRecorded')}</dd>${r ? `<dt>${t('transaction')}</dt><dd>${esc(r.txHash)}</dd>` : ''}</dl></details></div></section>`;
  const body = `<header class="bar"><a href="${to(s.l, '/')}" aria-label="${t('backToList')}">${t('list')}</a><h1${foreign(s, c)}>${esc(c.series_title)}　${esc(number(s, c.number))} ${esc(c.title)}</h1>${languageSwitch(s, path)}<output id="pos">1 / ${c.pages.length}</output></header>${note}
<main id="book" dir="rtl" tabindex="0" aria-label="${t('readsRightToLeft')}">${spreads.join('')}${end}</main><button id="next" aria-label="${t('next')}"></button><button id="prev" aria-label="${t('previous')}"></button><p id="hint">${t('hint')}</p>`;
  // Without a translation the page is the original with another frame, so search engines are sent to the original.
  return shell(s, { title: `${number(s, c.number)} ${c.title} | ${c.series_title}`, description: `${c.logline} ${say(s.l, 'descriptionSuffix')}`, body, cls: 'read', image: s.origin + to(c.shown, `/p/${c.id}/1.webp`), path, has: c.languages, canonical: c.shown, script: true });
}

const ISSUES = 'https://github.com/cloud-itonami/app-itonami-mangaka/issues';
/** Longer texts by language. One that is missing is shown in the next language of the fallback order. */
const CREDITS: Record<string, string> = {
  'ja-JP': `<h2>画像モデル</h2><p>Animagine XL 4.0（Cagliostro Research Lab）。CreativeML Open RAIL++-M ライセンス。商用を含む利用と、出力の公開が認められています。</p>
<h2>文章</h2><p>脚本は Claude が書き、決まった検査を通します。英語版の訳も Claude によるもので、人の翻訳者は入っていません。</p>
<h2>書体</h2><ul><li>しっぽりアンチック B1（せりふ）</li><li>デラゴシック One（叫び、題字）</li><li>レゲエ One（効果音）</li><li>ZEN 角ゴシック NEW（ナレーション）</li><li>Comic Neue（英語版のせりふ）</li></ul><p>いずれも SIL Open Font License 1.1。画像への使用と公開が認められています。</p>
<h2>記録</h2><p>各話の内容ハッシュは、開発用のローカルチェーン（Anvil、chainId 31337）に記録し、読み戻して照合します。公開チェーンや本番の L1 ではありません。</p>
<h2>訂正・苦情</h2><p><a href="${ISSUES}">GitHub の窓口</a>へお寄せください。</p>`,
  'en-US': `<h2>Pictures</h2><p>Animagine XL 4.0 (Cagliostro Research Lab), CreativeML Open RAIL++-M license. It allows use, including commercial use, and publication of the pictures.</p>
<h2>Words</h2><p>Claude writes the scripts in Japanese and translates them into English. A second, separate reading by Claude checks the translation. No human translator is involved.</p>
<h2>Typefaces</h2><ul><li>Comic Neue (dialogue)</li><li>Dela Gothic One (shouts and the title)</li><li>Reggae One (sound effects)</li><li>Zen Kaku Gothic New (narration)</li><li>Shippori Antique B1 (dialogue in Japanese)</li></ul><p>All under the SIL Open Font License 1.1, which allows use in published pictures.</p>
<h2>Record</h2><p>The hash of each chapter and of each translation is written to a local test chain (Anvil, chainId 31337) and read back. It is not a public chain and not a production L1.</p>
<h2>Corrections and complaints</h2><p>Please write to <a href="${ISSUES}">our GitHub page</a>.</p>`,
};
const NO_IMITATION: Record<string, string> = { 'ja-JP': '特定の作家や既存の作品をまねる指示は使いません。', 'en-US': 'It is never asked to imitate a particular artist or an existing work.' };
export const creditsPage = (s: Site) => {
  const own = negotiate(s.l.tag, s.d).find((x) => CREDITS[x.tag])!, title = say(s.l, 'credits');
  return shell(s, { title: `${title} | Mangaka`, description: title, cls: 'text', path: '/credits', has: offered(s.d), body: `${languageSwitch(s, '/credits')}<main><p><a href="${to(s.l, '/')}">Mangaka</a></p><h1>${esc(title)}</h1><p>${esc(say(s.l, 'aiNotice'))} ${NO_IMITATION[own.tag] ?? ''}</p><div lang="${lang(own)}">${CREDITS[own.tag]}</div></main>` });
};
export const notFoundPage = (s: Site) => shell(s, { title: `${say(s.l, 'notFound')} | Mangaka`, description: '', cls: 'text', body: `<main><h1>${esc(say(s.l, 'notFound'))}</h1><p>${esc(say(s.l, 'notFoundText'))}</p><p><a href="${to(s.l, '/')}">${esc(say(s.l, 'allChapters'))}</a></p></main>` });

export const STYLE = `:root{--ink:#111;--paper:#f7f6f2;--mute:#5d5b55;--line:#d9d6cd}*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.8 "Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif}a{color:inherit;text-underline-offset:.25em}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #c2410c;outline-offset:3px}img{display:block;max-width:100%;height:auto}
h1,h2{line-height:1.35;text-wrap:balance}.go{display:inline-block;background:var(--ink);color:#fff;text-decoration:none;font-weight:700;padding:.8em 1.6em}.go:hover{background:#3a3a3a}.by{font-weight:700;margin:0}.by span{border:1.5px solid;padding:.05em .5em;margin-left:.5em;font-size:.8em}
.home main{max-width:1080px;margin:auto;padding:clamp(16px,4vw,48px)}.hero{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(20px,5vw,64px);align-items:end}.cover img{border:2px solid var(--ink)}.hero h1{font-size:clamp(30px,5.4vw,60px);margin:.25em 0}.lead{font-size:1.1rem;max-width:30em}.actions{display:flex;flex-wrap:wrap;gap:16px 24px;align-items:center}
.list{margin-top:clamp(40px,7vw,88px)}.list ol{list-style:none;padding:0;margin:0;border-top:2px solid var(--ink)}.list li{border-bottom:1px solid var(--line)}.list li a{display:grid;grid-template-columns:92px 1fr;gap:20px;padding:18px 0;text-decoration:none}.list li a:hover b{text-decoration:underline}.list img{border:1px solid var(--ink)}.list p{margin:.2em 0;color:var(--mute)}.list time{font-size:.86rem;color:var(--mute)}
footer{max-width:1080px;margin:auto;padding:24px clamp(16px,4vw,48px) 56px;color:var(--mute);font-size:.9rem}footer nav{display:flex;flex-wrap:wrap;gap:8px 24px}.text main,.empty{max-width:42em;margin:auto;padding:32px 20px 72px}
nav.lang{display:flex;gap:4px;justify-content:flex-end;max-width:1080px;margin:auto;padding:12px clamp(16px,4vw,48px) 0;font-size:.9rem}.text nav.lang{max-width:42em;padding:12px 20px 0}nav.lang a,nav.lang b{padding:6px 10px;border:1.5px solid transparent}nav.lang b{border-color:currentColor}.bar nav.lang{margin:0;padding:0;font-size:inherit;flex:none}.bar nav.lang a,.bar nav.lang b{padding:3px 8px}.rtl{font-weight:700;margin:0 0 1em}.untranslated{margin:0;padding:8px 14px;background:#fff3c4;color:#111;font-size:.9rem}
@media(max-width:640px){.bar h1{font-size:.76rem}.hero{grid-template-columns:1fr}}
.read{background:#1b1b1b;color:#eee;overflow:hidden;height:100dvh;display:flex;flex-direction:column}.bar{display:flex;gap:16px;align-items:center;padding:calc(6px + env(safe-area-inset-top)) 14px 6px;background:#111;font-size:.86rem}.bar h1{font-size:inherit;font-weight:600;margin:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bar a{padding:6px 4px}.bar output{font-variant-numeric:tabular-nums}
#book{flex:1;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;outline:none}#book::-webkit-scrollbar{display:none}.spread{flex:0 0 100%;height:100%;display:flex;justify-content:center;align-items:center;scroll-snap-align:center}.spread img{height:100%;width:auto;max-width:50%;object-fit:contain;background:#fff}.spread.one img{max-width:100%}.fin{flex:0 0 100%;height:100%;overflow:auto;direction:ltr;scroll-snap-align:center;display:grid;place-items:center;padding:24px;background:var(--paper);color:var(--ink)}.fin>div{max-width:34em}.fin .links{display:flex;flex-wrap:wrap;gap:8px 24px}.fin .ai,.fin details{font-size:.86rem;color:var(--mute)}.fin dd{margin:0 0 .6em;overflow-wrap:anywhere}
#next,#prev{position:fixed;top:56px;bottom:0;width:22vw;border:0;background:none;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}#next{left:0}#prev{right:0}.at-end #next,.at-end #prev{width:0}#hint{position:fixed;left:16px;bottom:20px;margin:0;padding:.4em .9em;background:#111;color:#fff;font-size:.9rem;pointer-events:none;transition:opacity .4s}.moved #hint{opacity:0}
@media(max-aspect-ratio:1/1){.spread{display:contents}.spread img{flex:0 0 100%;width:100%;max-width:100%!important;height:100%;object-fit:contain;background:#1b1b1b;scroll-snap-align:center}}
@media(prefers-reduced-motion:no-preference){#book{scroll-behavior:smooth}}`;

/** Paging: the book scrolls right to left; left arrow, a tap on the left, space and swipe go forward. */
export const CLIENT_JS = `(()=>{const b=document.getElementById('book'),pos=document.getElementById('pos'),imgs=[...b.querySelectorAll('img')],total=imgs.length;
const step=d=>{b.scrollBy({left:-d*b.clientWidth});};
const seen=()=>{const m=b.getBoundingClientRect(),mid=m.left+m.width/2;const vis=imgs.filter(i=>{const r=i.getBoundingClientRect();return r.right>m.left+8&&r.left<m.right-8&&r.width>0});
const fin=b.querySelector('.fin').getBoundingClientRect(),end=fin.left<=mid&&fin.right>=mid;document.body.classList.toggle('at-end',end);
if(end)pos.textContent=document.body.dataset.end;else if(vis.length){const n=vis.map(i=>+i.dataset.n);const a=Math.min(...n),z=Math.max(...n);pos.textContent=(a===z?a:a+'-'+z)+' / '+total;try{history.replaceState(null,'','#p'+a)}catch{}document.querySelectorAll('.lang a').forEach(l=>{l.hash='p'+a})}
if(Math.abs(b.scrollLeft)>10)document.body.classList.add('moved')};
let t;b.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(seen,90)},{passive:true});
document.getElementById('next').onclick=()=>step(1);document.getElementById('prev').onclick=()=>step(-1);
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(['ArrowLeft',' ','PageDown','ArrowDown'].includes(e.key)){e.preventDefault();step(1)}if(['ArrowRight','PageUp','ArrowUp'].includes(e.key)){e.preventDefault();step(-1)}});
const m=/^#p(\\d+)$/.exec(location.hash);if(m){const i=imgs[+m[1]-1];if(i){b.style.scrollBehavior='auto';i.scrollIntoView({inline:'center',block:'nearest'});b.style.scrollBehavior=''}}seen();b.focus({preventScroll:true})})();`;
