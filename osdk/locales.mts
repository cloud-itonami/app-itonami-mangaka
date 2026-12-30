/**
 * The languages of the manga: the only place that says which are offered, which is the default and what is shown
 * when a language or a translation is missing (AWAI-4883). Instances of the object types MangaLocale and
 * MangaTerm in ontology.mts. The composer, the reader and the publisher all read this file; none keeps a list of
 * its own. No imports, so that the Worker and the drawing host can load it as it is.
 *
 * Tags are BCP 47 and a missing language is negotiated in the order of Tagengo (cloud-itonami/itonami ADR-0034):
 * the exact tag, the same language, then `fallbackOrder`. Interface texts are simple Unicode MessageFormat 2
 * patterns with variables only.
 */
export const UI_KEYS = ['chapterNumber', 'end', 'readingNote', 'byline', 'aiMade', 'aiNotice', 'chapters', 'readFirst', 'latest', 'preparing', 'pages', 'date', 'list', 'backToList', 'readsRightToLeft', 'next', 'previous', 'hint', 'chapterEnd', 'nextChapter', 'waitNext', 'previousChapter', 'allChapters', 'follow', 'record', 'hash', 'chain', 'chainValue', 'match', 'mismatch', 'notRecorded', 'transaction', 'credits', 'bot', 'descriptionSuffix', 'cover', 'pageAlt', 'finished', 'switchLabel', 'notTranslated', 'notFound', 'notFoundText', 'siteDescription'] as const;
export type UiKey = (typeof UI_KEYS)[number];
export type FontRole = 'Dialogue' | 'Loud' | 'Sfx' | 'Caption';
export type LineKind = 'speech' | 'shout' | 'think' | 'whisper' | 'caption';
export interface MangaLocale {
  readonly tag: string;
  /** The language's own name, on the switch. */
  readonly name: string;
  /** First part of the URL. The default language has none, so its URLs never change. */
  readonly path: string;
  /** False takes a language off the site without deleting its editions. */
  readonly offered: boolean;
  /** How a page is lettered. Sizes are in page units (a page is 1000 wide). */
  readonly lettering: {
    readonly direction: 'vertical-rl' | 'horizontal-tb';
    readonly fonts: Readonly<Record<FontRole, readonly [file: string, weight: number]>>;
    readonly size: Readonly<Record<LineKind, number>>;
    readonly upperCase: boolean;
    /** What a line may be made of (inside a character class). Anything else is a word left in another language. */
    readonly allowed: string;
    /** Longest line of a balloon, in characters. */
    readonly maxLine: number;
  };
  readonly ui: Readonly<Record<UiKey, string>>;
}
export interface LocaleDefinition { readonly defaultTag: string; readonly fallbackOrder: readonly string[]; readonly locales: readonly MangaLocale[] }
/** A name or word that must be the same in every chapter. */
export interface MangaTerm { readonly id: string; readonly terms: Readonly<Record<string, string>>; readonly note: string }

export const DEFINITION: LocaleDefinition = {
  defaultTag: 'ja-JP',
  fallbackOrder: ['en-US', 'ja-JP'],
  locales: [
    {
      tag: 'ja-JP', name: '日本語', path: '', offered: true,
      lettering: {
        direction: 'vertical-rl', upperCase: false, maxLine: 13,
        fonts: { Dialogue: ['ShipporiAntiqueB1-Regular.ttf', 400], Loud: ['DelaGothicOne-Regular.ttf', 400], Sfx: ['ReggaeOne-Regular.ttf', 400], Caption: ['ZenKakuGothicNew-Bold.ttf', 900] },
        size: { speech: 31, shout: 37, think: 31, whisper: 31, caption: 28 },
        allowed: '\\u3041-\\u3096\\u30a1-\\u30fa\\u30fc\\u3005\\u4e00-\\u9fff、。…―〜・「」『』!?\\uff01\\uff1f0-9〇♪\\s',
      },
      ui: {
        chapterNumber: '第{$n}話', end: 'つづく', readingNote: '', byline: '漫画 Mangaka', aiMade: 'AI 制作',
        aiNotice: 'この漫画は AI が制作しています。物語・絵・写植を自動で作り、検査に通ったものだけを公開します。',
        chapters: '各話', readFirst: '第1話から読む', latest: '最新の第{$n}話', preparing: '第一話を準備しています。', pages: '{$n}ページ', date: '{$y}年{$m}月{$d}日',
        list: '一覧', backToList: '各話一覧へ戻る', readsRightToLeft: '右から左へ読みます', next: '次のページ', previous: '前のページ', hint: '← 左へ進む',
        chapterEnd: '第{$n}話 おわり', nextChapter: '第{$n}話へ', waitNext: '次の夜をお待ちください。', previousChapter: '前の話', allChapters: '各話一覧', follow: 'あおぞらで追う',
        record: 'この話の記録', hash: '内容の SHA-256', chain: 'チェーンの環境', chainValue: '{$environment}（chainId {$chainId}）。読み戻し: {$result}', match: '一致', mismatch: '不一致', notRecorded: 'まだ記録していません', transaction: '取引',
        credits: '制作に使ったもの', bot: 'あおぞらの Mangaka', descriptionSuffix: 'AI 制作の漫画です。', cover: '{$title} 表紙', pageAlt: '{$n}ページ。{$text}', finished: 'おわり',
        switchLabel: '言語', notTranslated: 'この話はまだこの言語になっていません。', notFound: 'ページがありません', notFoundText: '公開を取りやめたか、URL が違います。', siteDescription: 'AI が制作する連載漫画',
      },
    },
    {
      tag: 'en-US', name: 'English', path: 'en', offered: true,
      lettering: {
        direction: 'horizontal-tb', upperCase: true, maxLine: 22,
        fonts: { Dialogue: ['ComicNeue-Bold.ttf', 700], Loud: ['DelaGothicOne-Regular.ttf', 400], Sfx: ['ReggaeOne-Regular.ttf', 400], Caption: ['ZenKakuGothicNew-Bold.ttf', 900] },
        size: { speech: 28, shout: 28, think: 28, whisper: 28, caption: 24 },
        allowed: "A-Za-z0-9.,!?'\\u2019\\u201c\\u201d:\\u2026\\u2014\\-\\u266a\\s",
      },
      ui: {
        chapterNumber: 'Chapter {$n}', end: 'To be continued', readingNote: 'Read right to left', byline: 'Manga by Mangaka', aiMade: 'Made by AI',
        aiNotice: 'This manga is made by AI: the story, the pictures, the lettering and this English translation. Only chapters that pass a quality check are published.',
        chapters: 'Chapters', readFirst: 'Start with chapter 1', latest: 'Latest: chapter {$n}', preparing: 'The first chapter is on its way.', pages: '{$n} pages', date: '{$monthName} {$d}, {$y}',
        list: 'Chapters', backToList: 'Back to the chapter list', readsRightToLeft: 'This manga reads from right to left', next: 'Next page', previous: 'Previous page', hint: '← Read right to left',
        chapterEnd: 'End of chapter {$n}', nextChapter: 'On to chapter {$n}', waitNext: 'Please wait for the next night.', previousChapter: 'Previous chapter', allChapters: 'All chapters', follow: 'Follow on Aozora (in Japanese)',
        record: 'Record of this chapter', hash: 'SHA-256 of the content', chain: 'Chain', chainValue: 'Local test chain, {$environment} (chainId {$chainId}). Read back: {$result}', match: 'matches', mismatch: 'does not match', notRecorded: 'Not recorded yet', transaction: 'Transaction',
        credits: 'What it is made with', bot: 'Mangaka on Aozora (in Japanese)', descriptionSuffix: 'A manga made and translated by AI.', cover: 'Cover of {$title}', pageAlt: 'Page {$n}. {$text}', finished: 'End',
        switchLabel: 'Language', notTranslated: 'This chapter is not in English yet. Its pages are shown in Japanese.', notFound: 'Page not found', notFoundText: 'It was taken down, or the address is wrong.', siteDescription: 'A manga serial made by AI',
      },
    },
  ],
};

export const TERMS: readonly MangaTerm[] = [
  { id: 'series', terms: { 'ja-JP': '三分おくれの灯台', 'en-US': 'The Lighthouse Three Minutes Late' }, note: 'Title of the series.' },
  { id: 'tsumugi', terms: { 'ja-JP': 'つむぎ', 'en-US': 'Tsumugi' }, note: 'Apprentice at the clock shop, 14. Quick, stubborn, warm. Short sentences.' },
  { id: 'kai', terms: { 'ja-JP': 'カイ', 'en-US': 'Kai' }, note: 'Keeper of the three minutes. Light, teasing, lonely underneath.' },
  { id: 'gen', terms: { 'ja-JP': '源さん', 'en-US': 'Gen' }, note: 'Runs the ship chandlery next door. Gruff and kind.' },
  { id: 'town', terms: { 'ja-JP': '澪ヶ浦', 'en-US': 'Miogaura' }, note: 'The harbour town.' },
  { id: 'gap', terms: { 'ja-JP': 'すきま', 'en-US': 'gap' }, note: 'The stopped three minutes, a gap in time.' },
  { id: 'keeper', terms: { 'ja-JP': '番人', 'en-US': 'keeper' }, note: 'What Kai is.' },
];

const primary = (tag: string) => tag.toLowerCase().split('-')[0]!;
export const offered = (d: LocaleDefinition = DEFINITION): MangaLocale[] => d.locales.filter((l) => l.offered || l.tag === d.defaultTag);
export const localeOf = (tag: string, d: LocaleDefinition = DEFINITION): MangaLocale => { const l = d.locales.find((x) => x.tag === tag); if (!l) throw new Error(`${tag} is not a language of this manga`); return l; };
export const defaultLocale = (d: LocaleDefinition = DEFINITION): MangaLocale => localeOf(d.defaultTag, d);
/** The languages to try for a request, best first. Always ends with one every chapter has: the default. */
export function negotiate(requested: string, d: LocaleDefinition = DEFINITION): MangaLocale[] {
  const all = offered(d), out: MangaLocale[] = [], push = (l?: MangaLocale) => { if (l && !out.includes(l)) out.push(l); };
  push(all.find((l) => l.tag.toLowerCase() === requested.toLowerCase()));
  all.filter((l) => primary(l.tag) === primary(requested)).forEach(push);
  for (const t of d.fallbackOrder) push(all.find((l) => l.tag === t));
  push(all.find((l) => l.tag === d.defaultTag));
  return out;
}
/** Fills the variables of a simple MessageFormat 2 pattern. A missing variable is an error, never shown to a reader. */
export const say = (l: MangaLocale, key: UiKey, vars: Record<string, string | number> = {}): string => l.ui[key].replace(/\{\$([A-Za-z]+)\}/g, (_, v: string) => { if (vars[v] === undefined) throw new Error(`${key}: ${v} is missing`); return String(vars[v]); });
export const term = (id: string, tag: string, terms: readonly MangaTerm[] = TERMS): string => { const t = terms.find((x) => x.id === id)?.terms[tag]; if (!t) throw new Error(`no ${tag} word for ${id}`); return t; };

/** What is wrong with a definition. Empty means it can be used. */
export function definitionFindings(d: LocaleDefinition = DEFINITION, terms: readonly MangaTerm[] = TERMS): string[] {
  const out: string[] = [], tags = d.locales.map((l) => l.tag), paths = d.locales.map((l) => l.path);
  if (new Set(tags).size !== tags.length || new Set(paths).size !== paths.length) out.push('two languages share a tag or a path');
  if (!tags.includes(d.defaultTag)) return [...out, 'the default language is not defined'];
  if (localeOf(d.defaultTag, d).path !== '') out.push('the default language must keep the URLs without a language');
  for (const t of d.fallbackOrder) if (!tags.includes(t)) out.push(`fallback to an unknown language: ${t}`);
  for (const l of d.locales) {
    if (Intl.getCanonicalLocales(l.tag)[0] !== l.tag) out.push(`${l.tag} is not a canonical BCP 47 tag`);
    if (l.tag !== d.defaultTag && !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/.test(l.path)) out.push(`${l.tag}: path`);
    for (const k of UI_KEYS) { const v = l.ui[k]; if (typeof v !== 'string' || (!v && k !== 'readingNote') || /[{}\\]|^\./.test(v.replace(/\{\$[A-Za-z]+\}/g, ''))) out.push(`${l.tag}: text ${k}`); }
    for (const t of terms) if (!t.terms[l.tag]) out.push(`${l.tag}: no word for ${t.id}`);
  }
  return out;
}
