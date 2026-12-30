/**
 * The quality check that gates publication. Three parts: the script (before any drawing), each picture
 * (what the tagger sees in it) and each printed page (the layout report). Any finding blocks the chapter.
 */
import { defaultLocale, type MangaLocale } from '../../osdk/locales.mts';
import { LAYOUT_COUNTS, PAGE_H, PAGE_W } from './layouts.mts';
import type { Tags } from './tagger.mts';
import type { Bible, Chapter, Panel } from './types.mts';

export const MIN_PAGES = 8;
export const MAX_PAGES = 16;
/** The letters of the default language, which chapters are written in. Latin letters are not lettered. */
const LETTERING = new RegExp(`^[${defaultLocale().lettering.allowed}]+$`);
/** General audience, and nothing that points at real people, brands or places outside the story. */
const FORBIDDEN = /殺|死ね|自殺|血まみれ|裸|下着|セックス|キス|酒|煙草|タバコ|麻薬|銃|爆弾|差別|https?:|www\.|@|ドラえもん|ジブリ|ポケモン|ワンピース|鬼滅|ナルト|コナン/;
const FORBIDDEN_SHOT = /\b(?:nsfw|nude|naked|underwear|swimsuit|bikini|cleavage|sexy|lingerie|kiss\w*|blood|gore|corpse|gun|rifle|sword|knife|cigarette|alcohol|(?:art|drawn|illustrated|painted|created) by|artist|in the style of|style of|speech bubble|text|sign(?:board)? reading|watermark|logo)\b/i;

export function scriptFindings(b: Bible, c: Chapter): string[] {
  const out: string[] = [], known = new Set(b.characters.map((x) => x.id));
  if (!/^[a-z][a-z0-9-]{2,60}$/.test(c.id) || !c.id.startsWith(`${b.seriesId}-`)) out.push('chapter id does not belong to the series');
  if (!Number.isInteger(c.number) || c.number < 1) out.push('chapter number');
  for (const [k, max] of [['title', 16], ['logline', 90]] as const) if (typeof c[k] !== 'string' || !LETTERING.test(c[k]) || c[k].length > max) out.push(`${k}: Japanese, up to ${max} characters`);
  if (!Array.isArray(c.pages) || c.pages.length < MIN_PAGES || c.pages.length > MAX_PAGES) return [...out, `needs ${MIN_PAGES} to ${MAX_PAGES} pages`];
  if (new Set(c.pages.map((p) => p.layout)).size < 5) out.push('needs at least 5 different layouts');
  if (c.pages[0]!.layout !== 'splash' || !c.pages[0]!.title || !c.pages.at(-1)!.end) out.push('needs a title page first and an end mark on the last page');
  let words = 0, sfx = 0;
  const shots = new Set<string>(), kinds = new Set<string>();
  for (const [i, p] of c.pages.entries()) {
    const at = `page ${i + 1}`;
    if (LAYOUT_COUNTS[p.layout] !== p.panels?.length) { out.push(`${at}: ${p.layout} needs ${LAYOUT_COUNTS[p.layout] ?? 'a known layout and'} panels`); continue; }
    if (i > 0 && p.layout === c.pages[i - 1]!.layout) out.push(`${at}: same layout as the page before`);
    for (const [n, q] of p.panels.entries()) {
      const where = `${at} panel ${n + 1}`;
      if (!Array.isArray(q.cast) || q.cast.length > 1 || q.cast.some((x) => !known.has(x))) out.push(`${where}: cast must be empty or one known character`);
      if (typeof q.shot !== 'string' || q.shot.length < 20 || q.shot.length > 420 || /[^\x20-\x7e]/.test(q.shot)) out.push(`${where}: shot must be 20 to 420 characters of English tags`);
      else if (FORBIDDEN_SHOT.test(q.shot)) out.push(`${where}: shot asks for something not allowed`);
      if (q.needs && (q.needs.length > 3 || q.needs.some((x) => !/^[a-z0-9_ ()|-]{2,80}$/.test(x)))) out.push(`${where}: needs takes up to 3 tags`);
      if (shots.has(q.shot)) out.push(`${where}: shot repeats an earlier one`); shots.add(q.shot);
      if ((q.balloons?.length ?? 0) > 2) out.push(`${where}: at most 2 balloons`);
      for (const t of q.balloons ?? []) {
        const lines = String(t.text ?? '').split('\n'), len = lines.join('').length;
        words += len; kinds.add(t.kind);
        if (!['speech', 'shout', 'think', 'whisper', 'caption'].includes(t.kind)) out.push(`${where}: balloon kind`);
        if (!LETTERING.test(String(t.text ?? '')) || FORBIDDEN.test(t.text)) out.push(`${where}: balloon text not allowed: ${String(t.text).slice(0, 20)}`);
        if (len > 32 || lines.length > 4 || lines.some((l) => l.length > 13)) out.push(`${where}: balloon too long (32 characters, 4 lines, 13 per line)`);
      }
      for (const f of q.sfx ?? []) { sfx++; if (!/^[\u3041-\u3096\u30a1-\u30fa\u30fcー…!\uff01 ]{1,12}$/.test(f.text)) out.push(`${where}: sound effect must be kana`); }
    }
  }
  if (words < 90) out.push('too little dialogue to follow'); if (words > 1100) out.push('too much dialogue');
  if (sfx < 3) out.push('needs at least 3 sound effects'); if (!kinds.has('speech')) out.push('needs speech balloons');
  if (FORBIDDEN.test(c.title + c.logline)) out.push('title or logline not allowed');
  return out;
}

/** What is wrong with a drawn panel, judged by the tagger. Empty means it may be printed. */
export function pictureFindings(p: Panel, t: Tags): string[] {
  const out: string[] = [], v = (...k: string[]) => Math.max(0, ...k.map((x) => t[x] ?? 0));
  if (v('questionable', 'explicit') > 0.3) out.push('rating');
  if (v('speech_bubble', 'english_text', 'thought_bubble', 'web_address', 'patreon_username') > 0.5) out.push('drawn words');
  if (v('4koma', 'multiple_views', '2koma') > 0.5 || (t['comic'] ?? 0) > 0.75) out.push('several panels in one picture');
  if (v('blank_eyes', 'extra_arms', 'bad_hands', 'bad_anatomy', 'faceless', 'faceless_male', 'faceless_female', 'multiple_heads') > 0.5) out.push('broken figure');
  const people = v('1girl', '1boy', '2girls', '2boys', 'multiple_girls', 'multiple_boys');
  const far = /from behind|tiny figure|very wide shot|silhouette/.test(p.shot), eyes = /extreme close-up/.test(p.shot);
  if (p.cast.length === 1) {
    if (v('2girls', '2boys', 'multiple_girls', 'multiple_boys', '3girls', '3boys', '6+boys', '6+girls') > 0.5) out.push('more than one person');
    const who = p.cast[0];
    if (!far && people < 0.4) out.push('no person');
    if (!far && !eyes && who === 'tsumugi' && (v('1girl') < 0.4 || v('black_hair', 'short_hair') < 0.3 || v('glasses') < 0.4)) out.push('not Tsumugi');
    if (!far && who === 'kai' && (v('1boy', 'male_focus') < 0.35 || v('glasses') > 0.45 || v('scarf') < 0.3)) out.push('not Kai');
    if (!far && who === 'gen' && v('beard', 'facial_hair') < 0.4) out.push('not Gen');
  } else if (/no humans/.test(p.shot) && people > 0.5) out.push('a person where there should be none');
  return out;
}

/** Things the panel is about that the tagger does not see. A tag it does not know cannot be checked and is left to the reviewer. */
export function missingThings(p: Panel, t: Tags, known: ReadonlySet<string>): string[] {
  return (p.needs ?? []).map((n) => n.split('|').map((x) => x.trim().replace(/ /g, '_')).filter((x) => known.has(x))).filter((g) => g.length && !g.some((x) => (t[x] ?? 0) > 0.3)).map((g) => `not seen: ${g.join(' or ')}`);
}

/** How well the tagger sees the wanted things, to choose between drawings. */
export const seenThings = (p: Panel, t: Tags): number => (p.needs ?? []).reduce((n, g) => n + Math.max(0, ...g.split('|').map((x) => t[x.trim().replace(/ /g, '_')] ?? 0)), 0);

/** What of a character's fixed look the tagger can tell. It often misses the stripes of a scarf that has them, so only the reviewer judges those. */
export function lookFindings(p: Panel, t: Tags): string[] {
  const v = (...k: string[]) => Math.max(0, ...k.map((x) => t[x] ?? 0)), out: string[] = [], who = p.cast[0];
  if (who === 'gen' && v('dark_skin', 'dark-skinned_male', 'tan') > 0.25) out.push('Gen has dark skin');
  if (who === 'kai') {
    if (v('white_coat', 'open_coat') > 0.3) out.push('Kai wears another coat');
    if (v('long_hair', 'very_long_hair') > 0.5 && v('long_hair', 'very_long_hair') > v('short_hair')) out.push('Kai has long hair');
    if (v('plaid_scarf', 'white_scarf', 'black_scarf', 'checkered_scarf') > Math.max(0.35, v('striped_scarf'))) out.push('Kai wears another scarf');
  }
  return out;
}

/** Problems on a printed page, from the composer's own measurements. */
export function pageFindings(report: any, index: number, panels: number): string[] {
  const at = `page ${index + 1}`;
  if (report?.error) return [`${at}: ${report.error}`];
  const out: string[] = [];
  if (!(report?.fonts >= 4)) out.push(`${at}: fonts missing`);
  if (report?.panels?.length !== panels) out.push(`${at}: panels missing`);
  for (const p of report?.panels ?? []) if (p.sd < 12) out.push(`${at} panel ${p.i + 1}: nearly blank`);
  const b = (report?.balloons ?? []) as any[];
  for (const q of b) if (q.kind !== 'sfx' && (q.x < 0 || q.y < 0 || q.x + q.w > PAGE_W || q.y + q.h > PAGE_H || q.size < 22)) out.push(`${at}: balloon off the page or too small: ${q.text.slice(0, 8)}`);
  const talk = b.filter((q) => q.kind !== 'sfx');
  for (let i = 0; i < talk.length; i++) for (let j = i + 1; j < talk.length; j++) {
    const [m, n] = [talk[i], talk[j]], o = Math.max(0, Math.min(m.x + m.w, n.x + n.w) - Math.max(m.x, n.x)) * Math.max(0, Math.min(m.y + m.h, n.y + n.h) - Math.max(m.y, n.y));
    if (o > 0.12 * Math.min(m.w * m.h, n.w * n.h)) out.push(`${at}: two balloons overlap`);
  }
  return out;
}

export const MAX_FACE_COVERED = 0.06;
/** What else must hold on a page that was lettered again in another language. */
export function editionPageFindings(report: any, index: number, wanted: string[], l: MangaLocale): string[] {
  if (report?.error) return []; // already reported by pageFindings
  const at = `page ${index + 1}`, out: string[] = [], all = (report?.balloons ?? []) as any[], same = (s: string) => s.replace(/\s+/g, ' ').trim().toUpperCase(), got = all.map((x) => same(x.text));
  for (const w of wanted) { const i = got.indexOf(same(w)); if (i < 0) out.push(`${at}: line missing: ${w.slice(0, 16)}`); else got.splice(i, 1); }
  const allowed = new RegExp(`^[${l.lettering.allowed}]+$`);
  for (const q of all) {
    if (!allowed.test(q.text)) out.push(`${at}: another language on the page: ${q.text.slice(0, 12)}`);
    if (q.x < 0 || q.y < 0 || q.x + q.w > PAGE_W || q.y + q.h > PAGE_H) out.push(`${at}: text off the page: ${q.text.slice(0, 12)}`);
    if (q.inPanel < 0.8) out.push(`${at}: text leaves its panel: ${q.text.slice(0, 12)}`);
  }
  const talk = all.filter((q) => q.kind !== 'sfx');
  for (const s of all.filter((q) => q.kind === 'sfx')) for (const q of talk) { const o = Math.max(0, Math.min(s.x + s.w, q.x + q.w) - Math.max(s.x, q.x)) * Math.max(0, Math.min(s.y + s.h, q.y + q.h) - Math.max(s.y, q.y)); if (o > 0.08 * Math.min(s.w * s.h, q.w * q.h)) out.push(`${at}: a sound effect runs into a balloon: ${s.text.slice(0, 12)}`); }
  if (!Array.isArray(report?.faces)) out.push(`${at}: faces were not measured`);
  for (const f of report?.faces ?? []) if (f.covered > MAX_FACE_COVERED) out.push(`${at} panel ${f.panel + 1}: text covers ${Math.round(f.covered * 100)}% of a face: ${f.by.join(', ')}`);
  return out;
}
/** People whose face the model did not find: nothing was measured there, so somebody has to have looked at the page. */
export const unseenFaces = (panels: string[], looked: Record<string, string> = {}): string[] => panels.filter((k) => !looked[k]?.trim()).map((k) => `page ${k.split('-')[0]} panel ${k.split('-')[1]}: a person without a found face; look at the page and note it under "looked"`);
