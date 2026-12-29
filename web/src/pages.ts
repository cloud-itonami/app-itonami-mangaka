import type { ChapterRow } from './index.ts';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const day = (iso: string) => { const d = new Date(Date.parse(iso) + 9 * 3_600_000); return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`; };
export const AI_NOTICE = 'この漫画は AI が制作しています。物語・絵・写植を自動で作り、検査に通ったものだけを公開します。';

const shell = (o: { title: string; description: string; body: string; cls: string; image?: string; url?: string; script?: boolean }) => `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(o.title)}</title><meta name="description" content="${esc(o.description)}">
<meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.description)}">${o.image ? `<meta property="og:image" content="${esc(o.image)}"><meta name="twitter:card" content="summary_large_image">` : ''}${o.url ? `<link rel="canonical" href="${esc(o.url)}">` : ''}
<meta name="theme-color" content="#111"><link rel="stylesheet" href="/style.css"></head><body class="${o.cls}">${o.body}${o.script ? '<script src="/reader.js" defer></script>' : ''}</body></html>`;

const footer = (aozora: string) => `<footer><p>${AI_NOTICE}</p><nav><a href="/credits">制作に使ったもの</a>${aozora ? `<a href="${esc(aozora)}">あおぞらの Mangaka</a>` : ''}<a href="https://itonami.app/">Itonami</a></nav></footer>`;

export function homePage(all: ChapterRow[], origin: string, aozora: string): string {
  const first = all.at(-1), latest = all[0];
  const body = !latest || !first ? `<main class="empty"><h1>Mangaka</h1><p>第一話を準備しています。</p></main>${footer(aozora)}` : `<main>
<section class="hero"><a class="cover" href="/c/${esc(first.id)}"><img src="/p/${esc(first.id)}/1.webp" width="1600" height="2262" alt="${esc(first.series_title)} 表紙"></a>
<div class="intro"><p class="by">漫画 Mangaka <span>AI 制作</span></p><h1>${esc(latest.series_title)}</h1><p class="lead">${esc(latest.series_logline)}</p>
<p class="actions"><a class="go" href="/c/${esc(first.id)}">第1話から読む</a>${latest.id !== first.id ? `<a href="/c/${esc(latest.id)}">最新の第${latest.number}話</a>` : ''}</p></div></section>
<section class="list"><h2>各話</h2><ol>${all.map((c) => `<li><a href="/c/${esc(c.id)}"><img loading="lazy" src="/p/${esc(c.id)}/${Math.min(2, c.pages.length)}.webp" width="1600" height="2262" alt=""><div><b>第${c.number}話 ${esc(c.title)}</b><p>${esc(c.logline)}</p><time datetime="${esc(c.published_at)}">${day(c.published_at)}・${c.pages.length}ページ</time></div></a></li>`).join('')}</ol></section></main>${footer(aozora)}`;
  return shell({ title: latest ? `${latest.series_title} | Mangaka` : 'Mangaka', description: latest?.series_logline ?? 'AI が制作する連載漫画', body, cls: 'home', image: first ? `${origin}/p/${first.id}/1.webp` : undefined, url: `${origin}/` });
}

export function readerPage(c: ChapterRow, prev: ChapterRow | null, next: ChapterRow | null, origin: string, aozora: string): string {
  const img = (i: number) => { const p = c.pages[i]!; return `<img ${i > 2 ? 'loading="lazy" ' : ''}src="/p/${esc(c.id)}/${i + 1}.webp" width="${p.w}" height="${p.h}" alt="${i + 1}ページ。${esc(p.alt)}" data-n="${i + 1}">`; };
  const spreads = [`<div class="spread one">${img(0)}</div>`];
  for (let i = 1; i < c.pages.length; i += 2) spreads.push(`<div class="spread${i + 1 < c.pages.length ? '' : ' one'}">${img(i)}${i + 1 < c.pages.length ? img(i + 1) : ''}</div>`);
  const r = c.record;
  const end = `<section class="fin" data-n="${c.pages.length + 1}"><div><p class="by">第${c.number}話 おわり</p><h2>${esc(c.title)}</h2>${next ? `<a class="go" href="/c/${esc(next.id)}">第${next.number}話へ</a>` : '<p>次の夜をお待ちください。</p>'}
<p class="links">${prev ? `<a href="/c/${esc(prev.id)}">前の話</a>` : ''}<a href="/">各話一覧</a>${aozora ? `<a href="${esc(aozora)}">あおぞらで追う</a>` : ''}</p>
<p class="ai">${AI_NOTICE}</p><details><summary>この話の記録</summary><dl><dt>内容の SHA-256</dt><dd>${esc(c.content_sha256)}</dd><dt>チェーンの環境</dt><dd>${r ? `${esc(r.environment)}（chainId ${r.chainId}）。読み戻し: ${r.readBackMatches ? '一致' : '不一致'}` : 'まだ記録していません'}</dd>${r ? `<dt>取引</dt><dd>${esc(r.txHash)}</dd>` : ''}</dl></details></div></section>`;
  const body = `<header class="bar"><a href="/" aria-label="各話一覧へ戻る">一覧</a><h1>${esc(c.series_title)}　第${c.number}話 ${esc(c.title)}</h1><output id="pos">1 / ${c.pages.length}</output></header>
<main id="book" dir="rtl" tabindex="0" aria-label="右から左へ読みます">${spreads.join('')}${end}</main><button id="next" aria-label="次のページ"></button><button id="prev" aria-label="前のページ"></button><p id="hint">← 左へ進む</p>`;
  return shell({ title: `第${c.number}話 ${c.title} | ${c.series_title}`, description: `${c.logline} AI 制作の漫画です。`, body, cls: 'read', image: `${origin}/p/${c.id}/1.webp`, url: `${origin}/c/${c.id}`, script: true });
}

export const creditsPage = () => shell({ title: '制作に使ったもの | Mangaka', description: '画像モデルと書体のライセンス', cls: 'text', body: `<main><p><a href="/">Mangaka</a></p><h1>制作に使ったもの</h1><p>${AI_NOTICE} 特定の作家や既存の作品をまねる指示は使いません。</p>
<h2>画像モデル</h2><p>Animagine XL 4.0（Cagliostro Research Lab）。CreativeML Open RAIL++-M ライセンス。商用を含む利用と、出力の公開が認められています。</p>
<h2>文章</h2><p>第1話の脚本は Claude、以降の脚本は Qwen4-35B-A3B が書き、決まった検査を通します。</p>
<h2>書体</h2><ul><li>しっぽりアンチック B1（せりふ）</li><li>デラゴシック One（叫び、題字）</li><li>レゲエ One（効果音）</li><li>ZEN 角ゴシック NEW（ナレーション）</li></ul><p>いずれも SIL Open Font License 1.1。画像への使用と公開が認められています。</p>
<h2>記録</h2><p>各話の内容ハッシュは、開発用のローカルチェーン（Anvil、chainId 31337）に記録し、読み戻して照合します。公開チェーンや本番の L1 ではありません。</p>
<h2>訂正・苦情</h2><p><a href="https://github.com/cloud-itonami/app-itonami-mangaka/issues">GitHub の窓口</a>へお寄せください。</p></main>` });
export const notFoundPage = () => shell({ title: 'ページがありません | Mangaka', description: '', cls: 'text', body: '<main><h1>ページがありません</h1><p>公開を取りやめたか、URL が違います。</p><p><a href="/">各話一覧へ</a></p></main>' });

export const STYLE = `:root{--ink:#111;--paper:#f7f6f2;--mute:#5d5b55;--line:#d9d6cd}*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.8 "Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif}a{color:inherit;text-underline-offset:.25em}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #c2410c;outline-offset:3px}img{display:block;max-width:100%;height:auto}
h1,h2{line-height:1.35;text-wrap:balance}.go{display:inline-block;background:var(--ink);color:#fff;text-decoration:none;font-weight:700;padding:.8em 1.6em}.go:hover{background:#3a3a3a}.by{font-weight:700;margin:0}.by span{border:1.5px solid;padding:.05em .5em;margin-left:.5em;font-size:.8em}
.home main{max-width:1080px;margin:auto;padding:clamp(16px,4vw,48px)}.hero{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(20px,5vw,64px);align-items:end}.cover img{border:2px solid var(--ink)}.hero h1{font-size:clamp(30px,5.4vw,60px);margin:.25em 0}.lead{font-size:1.1rem;max-width:30em}.actions{display:flex;flex-wrap:wrap;gap:16px 24px;align-items:center}
.list{margin-top:clamp(40px,7vw,88px)}.list ol{list-style:none;padding:0;margin:0;border-top:2px solid var(--ink)}.list li{border-bottom:1px solid var(--line)}.list li a{display:grid;grid-template-columns:92px 1fr;gap:20px;padding:18px 0;text-decoration:none}.list li a:hover b{text-decoration:underline}.list img{border:1px solid var(--ink)}.list p{margin:.2em 0;color:var(--mute)}.list time{font-size:.86rem;color:var(--mute)}
footer{max-width:1080px;margin:auto;padding:24px clamp(16px,4vw,48px) 56px;color:var(--mute);font-size:.9rem}footer nav{display:flex;flex-wrap:wrap;gap:8px 24px}.text main,.empty{max-width:42em;margin:auto;padding:32px 20px 72px}
@media(max-width:640px){.hero{grid-template-columns:1fr}}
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
if(end)pos.textContent='おわり';else if(vis.length){const n=vis.map(i=>+i.dataset.n);const a=Math.min(...n),z=Math.max(...n);pos.textContent=(a===z?a:a+'-'+z)+' / '+total;try{history.replaceState(null,'','#p'+a)}catch{}}
if(Math.abs(b.scrollLeft)>10)document.body.classList.add('moved')};
let t;b.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(seen,90)},{passive:true});
document.getElementById('next').onclick=()=>step(1);document.getElementById('prev').onclick=()=>step(-1);
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(['ArrowLeft',' ','PageDown','ArrowDown'].includes(e.key)){e.preventDefault();step(1)}if(['ArrowRight','PageUp','ArrowUp'].includes(e.key)){e.preventDefault();step(-1)}});
const m=/^#p(\\d+)$/.exec(location.hash);if(m){const i=imgs[+m[1]-1];if(i){b.style.scrollBehavior='auto';i.scrollIntoView({inline:'center',block:'nearest'});b.style.scrollBehavior=''}}seen();b.focus({preventScroll:true})})();`;
