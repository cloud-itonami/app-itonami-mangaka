/** The fixed look of each character. It starts at one chapter, so that chapters drawn before it stay exactly as they are. */
import { readFileSync } from 'node:fs';
import type { Bible } from './types.mts';

export interface Looks { from: number; negative: string; characters: Record<string, { tags: string; look: string; picture: string }> }
export const LOOKS: Looks = JSON.parse(readFileSync(new URL('../series/looks.json', import.meta.url), 'utf8'));
/** Chapters from here on are drawn with the fixed looks, lettered around the faces, and reviewed by the maker. */
export const MADE_FROM = LOOKS.from;

export function bibleFor(b: Bible, number: number, l: Looks = LOOKS): Bible {
  if (number < l.from) return b;
  return { ...b, negative: `${b.negative}, ${l.negative}`, characters: b.characters.map((c) => { const own = l.characters[c.id]; if (!own) throw new Error(`${c.id} has no fixed look`); return { ...c, tags: own.tags }; }) };
}
