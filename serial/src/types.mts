/** Data model of one serial chapter: script -> storyboard -> panels -> lettering -> page (AWAI-4783). */
export type Point = readonly [number, number];
export type BalloonKind = 'speech' | 'shout' | 'think' | 'whisper' | 'caption';
export type FxKind = 'focus' | 'speed' | 'flash' | 'gloom';

export interface Balloon {
  text: string;
  kind: BalloonKind;
  /** Centre inside the panel's bounding box, 0..1. Left out: the composer picks the quietest free corner. */
  at?: Point;
  /** Where the tail points, 0..1 in the panel. Never drawn for captions. */
  tail?: Point;
  size?: number;
  /** Who speaks. From the fixed looks on, the tail is pointed at this character's face when they are in the panel. */
  from?: string;
}
export interface Sfx { text: string; at: Point; size: number; rotate?: number; vertical?: boolean; invert?: boolean }
export interface Panel {
  /** Character ids from the bible; their fixed look is put into the prompt so they stay the same person. */
  cast: string[];
  /** What the picture shows, as image-model tags. Never the words the reader sees. */
  shot: string;
  balloons?: Balloon[];
  sfx?: Sfx[];
  fx?: FxKind;
  /** What the tagger has to see in the picture, as Danbooru tags; "boat|ship" is met by either. */
  needs?: string[];
  /** Which part of the picture must stay visible when it is cropped, 0..1. */
  focus?: Point;
  zoom?: number;
  flip?: boolean;
  seed?: number;
}
export interface Page { layout: string; panels: Panel[]; title?: boolean; end?: boolean }
export interface Chapter { id: string; number: number; title: string; logline: string; pages: Page[] }
export interface Character { id: string; name: string; tags: string; about: string }
export interface Bible {
  seriesId: string; title: string; logline: string; world: string; rules: string[];
  characters: Character[]; style: string; negative: string;
}
