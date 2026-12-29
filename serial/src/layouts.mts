/**
 * Page layouts on a 1000 x 1414 page, panels in right-to-left reading order.
 * A polygon that touches or crosses the page edge bleeds off the page.
 */
import type { Point } from './types.mts';
export const PAGE_W = 1000;
export const PAGE_H = 1414;
type Poly = readonly Point[];
const r = (x0: number, y0: number, x1: number, y1: number): Poly => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const L = 46, R = 954, T = 50, B = 1364;

export const LAYOUTS: Readonly<Record<string, readonly Poly[]>> = Object.freeze({
  splash: [r(-10, -10, 1010, 1424)],
  // wide establishing bleed, two middle, wide close
  open4: [r(-10, -10, 1010, 470), r(420, 492, R, 900), r(L, 492, 402, 900), r(L, 922, R, B)],
  // slanted middle tier
  talk4: [r(500, T, R, 480), r(L, T, 482, 480), [[L, 502], [R, 502], [R, 760], [L, 850]], [[L, 874], [R, 784], [1010, 1424], [-10, 1424]]],
  // big diagonal run, three beats below
  run4: [[[-10, -10], [1010, -10], [1010, 560], [-10, 700]], [[560, 646], [R, 584], [R, B], [560, B]], [[L, 716], [542, 648], [542, 1010], [L, 1010]], r(L, 1032, 542, B)],
  // tall reveal at the right, three stacked at the left
  tall4: [r(400, -10, 1010, 860), r(L, T, 382, 440), r(L, 462, 382, 860), r(-10, 882, 1010, 1424)],
  // hero panel then two beats
  hero3: [r(-10, -10, 1010, 850), [[470, 872], [R, 872], [R, B], [540, B]], [[L, 872], [450, 872], [520, B], [L, B]]],
  beats4: [r(L, T, R, 500), r(520, 522, R, 880), r(L, 522, 502, 880), r(-10, 902, 1010, 1424)],
  memory4: [r(-10, -10, 1010, 480), r(540, 502, R, 880), r(L, 502, 522, 880), [[-10, 960], [1010, 902], [1010, 1424], [-10, 1424]]],
  rapid5: [[[380, T], [R, T], [R, 480], [470, 480]], [[L, T], [360, T], [450, 480], [L, 480]], r(L, 502, R, 800), [[540, 822], [R, 822], [R, B], [470, B]], [[L, 822], [520, 822], [450, B], [L, B]]],
  light3: [r(-10, -10, 1010, 760), r(L, 782, R, 1120), r(L, 1142, R, B)],
  close4: [r(460, T, R, 460), r(L, T, 442, 460), r(L, 482, R, 780), r(-10, 802, 1010, 1424)],
});
export const LAYOUT_COUNTS = Object.fromEntries(Object.entries(LAYOUTS).map(([k, v]) => [k, v.length]));

export function bbox(p: Poly) {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
}
/** SDXL training sizes; the one closest to the panel's shape is drawn. */
const SIZES = [[1024, 1024], [1152, 896], [896, 1152], [1216, 832], [832, 1216], [1344, 768], [768, 1344], [1536, 640]] as const;
export function drawSize(p: Poly): readonly [number, number] {
  const b = bbox(p), a = Math.log(b.w / b.h);
  return [...SIZES].sort((s, t) => Math.abs(Math.log(s[0] / s[1]) - a) - Math.abs(Math.log(t[0] / t[1]) - a))[0]!;
}
