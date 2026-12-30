/** Puts a chapter into another language, and checks the wording before anything is lettered (AWAI-4883). */
import { createHash } from 'node:crypto';
import { TERMS, defaultLocale, localeOf, type MangaLocale } from '../../osdk/locales.mts';
import { MODEL, ask } from './claude.mts';
import type { Balloon, Bible, Chapter, Point, Sfx } from './types.mts';

/** A line is its wording, or its wording with another place or size than the original line has. */
export type TranslatedLine = string | { text: string; at?: Point; size?: number; tail?: Point | null };
/** `review` is an independent reading of the finished wording; it counts only for the exact text it was made on. */
export interface Translation {
  chapterId: string; tag: string; translationSource: string; title: string; logline: string;
  lines: Record<string, TranslatedLine>;
  /** Panels with a person whose face the model does not find, and what somebody who looked at the lettered page saw. */
  looked?: Record<string, string>; sourceSha256?: string; review?: { by: string; at: string; textSha256: string; verdict: 'natural'; notes: string };
}
const textOf = (l: TranslatedLine | undefined) => (typeof l === 'string' ? l : l?.text ?? '');
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

/** Every line of a chapter with its id: page-panel-b0 for balloons and captions, page-panel-s0 for sound effects. */
export function linesOf(c: Chapter): { id: string; kind: string; text: string; cast: string[] }[] {
  return c.pages.flatMap((p, i) => p.panels.flatMap((q, n) => [
    ...(q.balloons ?? []).map((b, k) => ({ id: `${i + 1}-${n + 1}-b${k}`, kind: b.kind as string, text: b.text, cast: q.cast })),
    ...(q.sfx ?? []).map((s, k) => ({ id: `${i + 1}-${n + 1}-s${k}`, kind: 'sfx', text: s.text, cast: q.cast })),
  ]));
}
export const sourceDigest = (c: Chapter) => sha([c.id, c.title, c.logline, linesOf(c).map((l) => [l.id, l.text])]);
export const wordingDigest = (t: Translation) => sha([t.title, t.logline, Object.keys(t.lines).sort().map((k) => [k, textOf(t.lines[k])])]);

/** The chapter with its words in the other language. Pictures, panels and reading order are the original's. */
export function translated(c: Chapter, t: Translation): Chapter {
  const put = <T extends Balloon | Sfx>(o: T, l: TranslatedLine | undefined): T => {
    if (l === undefined) throw new Error('a line has no translation');
    const m = typeof l === 'string' ? { text: l } : l, out: any = { ...o, ...m };
    if (m.size === undefined && 'kind' in o) delete out.size; // a size fitted to the original wording
    if (out.tail === null) delete out.tail;
    return out;
  };
  return { ...c, title: t.title, logline: t.logline, pages: c.pages.map((p, i) => ({ ...p, panels: p.panels.map((q, n) => ({
    ...q,
    ...(q.balloons ? { balloons: q.balloons.map((b, k) => put(b, t.lines[`${i + 1}-${n + 1}-b${k}`])) } : {}),
    ...(q.sfx ? { sfx: q.sfx.map((s, k) => put(s, t.lines[`${i + 1}-${n + 1}-s${k}`])) } : {}),
  })) })) };
}

const DIGIT: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const kanji = (s: string) => { const [a, b] = s.includes('十') ? s.split('十') : ['', s]; return (s.includes('十') ? (a ? DIGIT[a]! : 1) * 10 : 0) + (b ? DIGIT[b]! : 0); };
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** Facts of the plot that a translation must not lose: clock times, minutes and seconds. */
export function factsIn(source: string): { fact: string; en: RegExp }[] {
  const s = source.replace(/\s/g, ''), out: { fact: string; en: RegExp }[] = [], N = '[一二三四五六七八九十]+';
  const rest = s.replace(new RegExp(`(${N})時(${N})分`, 'g'), (m, h, n) => { out.push({ fact: m, en: new RegExp(`\\b${kanji(h)}:${String(kanji(n)).padStart(2, '0')}\\b`) }); return ''; });
  for (const m of rest.matchAll(new RegExp(`(${N})(分|秒)(?!の一)`, 'g'))) { const n = kanji(m[1]!); out.push({ fact: m[0], en: new RegExp(`\\b(?:${WORDS[n] ?? n}|${n})[ -](?:\\w+ )?${m[2] === '分' ? 'minute' : 'second'}`, 'i') }); }
  return out;
}

/** Why this translation may not be lettered. Empty means it may. */
export function translationFindings(c: Chapter, t: Translation, l: MangaLocale): string[] {
  const out: string[] = [], lines = linesOf(c), ids = new Set(lines.map((x) => x.id)), base = defaultLocale().tag;
  if (t.chapterId !== c.id || t.tag !== l.tag) out.push('translation of another chapter or language');
  if (t.sourceSha256 !== sourceDigest(c)) out.push('the original wording has changed since it was translated');
  for (const k of Object.keys(t.lines)) if (!ids.has(k)) out.push(`${k}: no such line`);
  const allowed = new RegExp(`^[${l.lettering.allowed}]+$`), all = [{ id: 'title', kind: 'title', text: c.title }, { id: 'logline', kind: 'logline', text: c.logline }, ...lines];
  for (const s of all) {
    const text = s.id === 'title' ? t.title : s.id === 'logline' ? t.logline : textOf(t.lines[s.id]), flat = text.replace(/\s+/g, ' ');
    if (!text.trim()) { out.push(`${s.id}: not translated`); continue; }
    if (!allowed.test(text)) out.push(`${s.id}: letters of another language: ${[...text].filter((x) => !new RegExp(`[${l.lettering.allowed}]`).test(x)).join('')}`);
    if (s.kind === 'sfx' && flat.length > 18) out.push(`${s.id}: sound effect too long`);
    if (!['sfx', 'title', 'logline'].includes(s.kind) && flat.length > 80) out.push(`${s.id}: too long for a balloon`);
    if (/  |\s[.,!?]|\.\.\.\.|!!!/.test(text)) out.push(`${s.id}: spacing or punctuation`);
    for (const w of TERMS) if (s.text.replace(/\n/g, '').includes(w.terms[base]!) && !flat.toLowerCase().includes(w.terms[l.tag]!.toLowerCase())) out.push(`${s.id}: says ${w.terms[base]} but not ${w.terms[l.tag]}`);
    if (l.tag.startsWith('en')) for (const f of factsIn(s.text)) if (!f.en.test(flat)) out.push(`${s.id}: ${f.fact} is lost`);
  }
  if (!t.review || t.review.verdict !== 'natural' || t.review.textSha256 !== wordingDigest(t)) out.push('no independent review of this wording');
  return out;
}

const REVIEW = { type: 'object', additionalProperties: false, required: ['problems', 'note'], properties: { note: { type: 'string' }, problems: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'serious', 'why', 'better'], properties: { id: { type: 'string' }, serious: { type: 'boolean' }, why: { type: 'string' }, better: { type: 'string' } } } } } };
/** An independent reading of the wording by a reader that did not write it. Only a serious problem holds the edition back. */
export async function reviewWording(b: Bible, c: Chapter, t: Translation): Promise<{ problems: { id: string; serious: boolean; why: string; better: string }[]; review: Translation['review'] | null }> {
  const l = localeOf(t.tag), rows = linesOf(c).map((x) => { const [p, q] = x.id.split('-').map(Number); return { id: x.id, kind: x.kind, onPanel: x.cast[0] ?? null, picture: c.pages[p! - 1]!.panels[q! - 1]!.shot, original: x.text.replace(/\n/g, ''), translation: textOf(t.lines[x.id]) }; });
  const said = await ask('You are an experienced editor of translated manga.', [{ text: `Review a translation of a Japanese manga chapter into ${l.name} (${l.tag}) for readers aged 10 and up. Read the whole chapter first, then judge each line in order. Report only real problems: unnatural or stiff wording, a wrong meaning, a lost plot fact, a voice that does not fit the speaker, or a sound effect that does not fit the picture. Do not report matters of taste where the line already works. Set "serious" to true when a native reader would stumble over the line or misunderstand it. Clock times stay in 24-hour form on purpose. onPanel is who is drawn, usually but not always the speaker.\n\n${JSON.stringify({ world: b.world, characters: b.characters.map((x) => ({ id: x.id, about: x.about })), glossary: TERMS, title: [c.title, t.title], logline: [c.logline, t.logline], lines: rows })}` }], REVIEW, { timeoutMs: 300_000 });
  const serious = said.problems.some((p: any) => p.serious);
  return { problems: said.problems, review: serious ? null : { by: `${MODEL}, separate session without the translator's notes`, at: new Date().toISOString(), textSha256: wordingDigest(t), verdict: 'natural', notes: said.note } };
}
