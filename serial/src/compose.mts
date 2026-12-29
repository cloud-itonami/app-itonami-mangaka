/** Page composition on gad: one HTML page per manga page, printed by headless Chromium without network. */
import { createHash } from 'node:crypto';
import { chmodSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { LAYOUTS, PAGE_H, PAGE_W } from './layouts.mts';
import type { Bible, Chapter } from './types.mts';

export const PAGE_SCALE = 1.6;
export const FONTS = Object.freeze({
  Dialogue: ['ShipporiAntiqueB1-Regular.ttf', 400], Loud: ['DelaGothicOne-Regular.ttf', 400],
  Sfx: ['ReggaeOne-Regular.ttf', 400], Caption: ['ZenKakuGothicNew-Bold.ttf', 900],
} as const);
export const BROWSER_IMAGE = 'mcr.microsoft.com/playwright:v1.56.0-noble';
const NUM = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export const kanjiNumber = (n: number) => (n < 10 ? NUM[n]! : n < 100 ? `${n >= 20 ? NUM[Math.floor(n / 10)] : ''}十${n % 10 ? NUM[n % 10] : ''}` : String(n));

export function pageHtml(b: Bible, c: Chapter, index: number, images: readonly string[]): string {
  const page = c.pages[index]!, script = stripTypeScriptTypes(readFileSync(new URL('./compose-page.ts', import.meta.url), 'utf8'));
  const data = {
    polys: LAYOUTS[page.layout], panels: page.panels.map(({ shot: _s, cast: _c, ...p }) => p), images,
    title: page.title ? { series: b.title, chapter: c.title, number: `第${kanjiNumber(c.number)}話` } : null, end: page.end === true, scale: PAGE_SCALE,
    seed: createHash('sha256').update(`${c.id}/${index}`).digest().readUInt32LE(0),
  };
  const faces = Object.entries(FONTS).map(([f, [file, weight]]) => `@font-face{font-family:${f};src:url(file:///fonts/${file});font-weight:${weight}}`).join('');
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><style>${faces}
*{margin:0;padding:0;box-sizing:border-box}html,body{width:${PAGE_W * PAGE_SCALE}px;height:${PAGE_H * PAGE_SCALE}px;overflow:hidden;background:#fff}
#stage{position:absolute;transform-origin:0 0;transform:scale(${PAGE_SCALE});width:${PAGE_W}px;height:${PAGE_H}px}canvas{position:absolute;left:0;top:0}
svg,#text{position:absolute;inset:0;width:${PAGE_W}px;height:${PAGE_H}px;overflow:visible}#text>div{position:absolute;white-space:nowrap;color:#000}
.b{writing-mode:vertical-rl;transform:translate(-50%,-50%);font-family:Dialogue;line-height:1.34;letter-spacing:.02em}.b.shout{font-family:Loud}.b.caption{font-family:Caption;font-weight:900}
.tcy{text-combine-upright:all}.sfx{font-family:Sfx;line-height:1;-webkit-text-stroke:.17em #fff;paint-order:stroke fill;letter-spacing:-.02em}.sfx.v{writing-mode:vertical-rl}.sfx.inv{color:#fff!important;-webkit-text-stroke-color:#000}
.title{writing-mode:vertical-rl;right:44px;top:56px;font:400 104px/1 Loud;-webkit-text-stroke:20px #fff;paint-order:stroke fill;letter-spacing:.02em}
.chapter{writing-mode:vertical-rl;left:54px;bottom:64px;font:900 40px/1 Caption;background:#000;color:#fff!important;padding:26px 14px;letter-spacing:.06em}
.end{right:34px;bottom:30px;font:900 26px/1 Caption;background:#fff;border:2.4px solid #000;padding:9px 14px}</style>
<canvas></canvas><div id="stage"><svg viewBox="0 0 ${PAGE_W} ${PAGE_H}"></svg><div id="text"></div></div>
<script>const PAGE=${JSON.stringify(data).replace(/</g, '\\u003c')};</script><script>${script.replace(/<\/script/g, '<\\/script')}</script></html>`;
}

/** Prints the pages in `dir` (picture links in the HTML are relative to it). The browser runs without network and sees only this folder and the fonts. */
export async function printPages(dir: string, fonts: string, htmls: readonly string[]): Promise<any[]> {
  const { execFile } = await import('node:child_process');
  const files = [...htmls.flatMap((_, i) => [`${i + 1}.html`]), 'driver.mjs'];
  htmls.forEach((h, i) => { writeFileSync(join(dir, `${i + 1}.html`), h); rmSync(join(dir, `${i + 1}.webp`), { force: true }); rmSync(join(dir, `${i + 1}.json`), { force: true }); });
  writeFileSync(join(dir, 'driver.mjs'), stripTypeScriptTypes(readFileSync(new URL('./print-driver.ts', import.meta.url), 'utf8')));
  chmodSync(dir, 0o777);
  try {
    await new Promise<void>((ok, no) => execFile('docker', ['run', '--rm', '--network=none', '--memory=6g', '--cpus=6', '--shm-size=1g', '-v', `${fonts}:/fonts:ro`, '-v', `${dir}:/job`, BROWSER_IMAGE, 'node', '/job/driver.mjs'], { timeout: 600_000, maxBuffer: 1 << 24 }, (e, _o, err) => (e ? no(new Error(`printing failed: ${String(err).slice(-300)}`)) : ok())));
    return htmls.map((_, i) => JSON.parse(readFileSync(join(dir, `${i + 1}.json`), 'utf8')));
  } finally { for (const f of files) rmSync(join(dir, f), { force: true }); }
}
