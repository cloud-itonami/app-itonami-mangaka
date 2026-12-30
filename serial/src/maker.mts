/**
 * Makes the next chapters ahead of time, so that the weekly schedule always has a checked one in stock.
 * launchd calls `make` a few times a day; with enough in stock it does nothing.
 *   node maker.mts make            script -> critic -> pictures -> page review -> whole reading -> stock
 *   node maker.mts status          what is in stock, what is being made, and why it stopped
 *   node maker.mts resume          go on after a chapter was blocked, with a fresh set of tries
 * Claude writes and reviews (always in separate sessions), gad draws and letters, and the rules of quality.mts hold
 * for everything. Each step is saved, so a run that was cut off carries on. A chapter that is not accepted never
 * reaches the stock, and only the stock is published.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LimitReached, MODEL, ask, type Part } from './claude.mts';
import { LAYOUT_COUNTS } from './layouts.mts';
import { LOOKS, MADE_FROM, bibleFor } from './looks.mts';
import { scriptFindings } from './quality.mts';
import { Blocked, P, Working, chapterFile, load, log, madeFile, makingFile, run, stockAfter, stopFile, store, studio, takeLock, type Made, type State } from './run.mts';
import { sha256 } from './store.mts';
import type { Balloon, Bible, Chapter, Panel } from './types.mts';

/** Chapters kept ready. With two, one is still left on the day the other one is published. */
export const STOCK = 2;
const SCRIPT_TRIES = 6, PAGE_ROUNDS = 16, SAME_PANEL = 3, CHOICES = 4;
const TAGS = 'The picture model knows Danbooru tags, not sentences: name things with common tags (stuffed animal, stuffed whale, boat, pier, umbrella, envelope), put the most important thing first, and raise it when it must be seen, as in (stuffed whale:1.3). It cannot draw rare objects, exact mechanisms, a thing that is half hidden, or two things that touch in a special way.';
const LAYOUTS_OPEN = Object.keys(LAYOUT_COUNTS).filter((k) => k !== 'splash');

export interface Making {
  id: string; number: number; step: 'script' | 'board' | 'pages'; tries: number; round: number; startedAt: string; blocked?: string;
  chapter?: Chapter; scriptReview?: string; notes?: string[];
  /** Drawing to start from, by panel, and how often a panel was refused. */
  from: Record<string, number>; refused: Record<string, string[]>;
  /** Panels refused twice: several drawings are made and one is chosen. */
  choose?: Record<string, number>; picks?: Record<string, number>;
  /** Pages a reviewer accepted, by the hash of the page. */
  accepted: Record<string, string>; history: string[];
}
type Ask = typeof ask;

// ---- Script ----------------------------------------------------------------------------------------------------
const str = { type: 'string' }, obj = (properties: Record<string, unknown>, optional: string[] = []) => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties).filter((k) => !optional.includes(k)) }), list = (items: unknown) => ({ type: 'array', items });
const SCRIPT = obj({
  plan: str, title: str, logline: str,
  pages: list(obj({ layout: { type: 'string', enum: Object.keys(LAYOUT_COUNTS) }, panels: list(obj({
    cast: list({ type: 'string', enum: Object.keys(LOOKS.characters) }), shot: str, needs: list(str),
    balloons: list(obj({ kind: { type: 'string', enum: ['speech', 'shout', 'think', 'whisper', 'caption'] }, text: str, from: { type: 'string', enum: [...Object.keys(LOOKS.characters), 'narration'] } })),
    sfx: list(obj({ text: str, size: { type: 'string', enum: ['small', 'medium', 'large'] } })),
    fx: { type: 'string', enum: ['none', 'focus', 'speed', 'flash', 'gloom'] },
  })) })),
});
const SFX_SIZE: Record<string, number> = { small: 58, medium: 88, large: 130 };

/** The writer's answer in the form the studio takes. Dots are dropped from sounds: the lettering font draws them as triangles. */
export function chapterOf(b: Bible, number: number, s: any): Chapter {
  const panel = (q: any): Panel => ({
    cast: q.cast, shot: String(q.shot).trim(),
    ...(q.needs?.length ? { needs: q.needs } : {}),
    ...(q.fx && q.fx !== 'none' ? { fx: q.fx } : {}),
    ...(q.balloons.length ? { balloons: q.balloons.map((t: any): Balloon => ({ kind: t.kind, text: String(t.text).trim(), ...(t.from && t.from !== 'narration' && t.kind !== 'caption' ? { from: t.from } : {}) })) } : {}),
    ...(q.sfx.length ? { sfx: q.sfx.map((f: any, i: number) => ({ text: String(f.text).replace(/…+/g, ''), at: [i ? 0.25 : 0.7, i ? 0.3 : 0.75] as const, size: SFX_SIZE[f.size] ?? 88, rotate: -8 })) } : {}),
  });
  return { id: `${b.seriesId}-${String(number).padStart(3, '0')}`, number, title: s.title.trim(), logline: s.logline.trim(), pages: s.pages.map((p: any, i: number) => ({ layout: p.layout, panels: p.panels.map(panel), ...(i === 0 ? { title: true } : {}), ...(i === s.pages.length - 1 ? { end: true } : {}) })) };
}
/** What was told so far, for the writer and the critic. */
export const synopsis = (c: Chapter) => ({ number: c.number, title: c.title, logline: c.logline, pages: c.pages.map((p) => p.panels.map((q) => `${q.cast[0] ?? '-'}: ${(q.balloons ?? []).map((t) => `[${t.kind}] ${t.text.replace(/\n/g, '')}`).join(' ') || `(${q.shot.slice(0, 80)})`}`)) });
/** Rules for the maker's own scripts, on top of the ones every script has to keep. */
export function makerFindings(b: Bible, c: Chapter, earlier: Chapter[]): string[] {
  const out = scriptFindings(b, c), seen = new Map<string, number>();
  if (c.pages.length < 10 || c.pages.length > 12) out.push('needs 10 to 12 pages');
  if (c.pages.slice(1).some((p) => p.layout === 'splash')) out.push('splash is only for the title page');
  if (c.pages[0]?.panels.some((q) => q.balloons?.length || q.sfx?.length)) out.push('page 1: the title page has no text of its own');
  for (const e of earlier) if (e.title === c.title) out.push(`the title is the one of chapter ${e.number}`);
  for (const [i, p] of c.pages.entries()) for (const [n, q] of p.panels.entries()) {
    for (const t of q.balloons ?? []) { if (t.kind !== 'caption' && !t.from) out.push(`page ${i + 1} panel ${n + 1}: nobody says "${t.text.slice(0, 8)}"`); seen.set(t.text, (seen.get(t.text) ?? 0) + 1); if (t.text.split('\n').some((l) => l.length > 10)) out.push(`page ${i + 1} panel ${n + 1}: a line of "${t.text.slice(0, 8)}" is longer than 9 characters`); }
    if (!q.cast.length && !/no humans|silhouette|hands?|from behind|child|crowd|people/.test(q.shot)) out.push(`page ${i + 1} panel ${n + 1}: a picture without a character says "no humans"`);
  }
  for (const [t, n] of seen) if (n > 1 && t.replace(/[…。、!?\s]/g, '').length > 3) out.push(`the line "${t.slice(0, 10)}" comes ${n} times`);
  return out;
}
const RULES = `Form:
- 11 pages (10 to 12). Page 1 is the title page: layout "splash", one panel, no balloons, no sounds. Never use "splash" again. Never the same layout twice in a row; use at least 8 different ones.
- Layouts and their number of panels, in right-to-left reading order: ${LAYOUTS_OPEN.map((k) => `${k} ${LAYOUT_COUNTS[k]}`).join(', ')}. The first panel of open4, run4, hero3, memory4, light3 and the last of talk4, tall4, beats4, memory4, close4 are the big ones. run4 suits running, light3 the moment the lighthouse lights up, memory4 a memory.
- ${TAGS} The lost thing must be something it draws well at first sight, because it comes back in many panels; always name it with the same tags.
- cast: nobody or exactly one character per panel. The picture model cannot draw two people who look right, so conversations are cut from face to face.
- shot: 20 to 300 characters of English image tags separated by commas: what the character does, expression, how close, camera angle, place, light. Do not describe hair, clothes or age: the fixed look is added. A panel without a character starts with "no humans" and shows one simple thing or a landscape the model can draw without error. Avoid tricky hands, several objects handled at once, written words, clocks that must show an exact time, and mirrors. Say "upper body", "portrait" or "full body"; use "extreme close-up" at most once. No shot is repeated.
- needs: up to 3 Danbooru tags, for the things that must be seen for the panel to work and that a tagger can recognise; "boat|ship" is met by either. A drawing without them is passed over when a better one comes. Leave it empty when only the character matters. Never list the character's own look.
- Balloons: Japanese for readers from 10 up, natural spoken language. At most 2 per panel, at most 32 characters each, in at most 4 lines of at most 9 characters (the text runs downwards and many panels are low), broken with a newline where a reader would pause. Clock times in kanji (十七時四十二分). No Latin letters, no Arabic digits. "from" is who says it, "narration" for captions. A speaker does not have to be in the picture.
- Sounds: kana only, up to 8 characters, 4 to 9 in the chapter, only where something really makes a sound (シン…… for silence is fine).
- title up to 12 characters, logline up to 60 characters, both Japanese, without giving the ending away.
- Quiet wit, small true feelings, something the reader finds out. Show it in the pictures and leave things unsaid.`;
const storySoFar = (b: Bible, earlier: Chapter[]) => JSON.stringify({ series: b.title, world: b.world, rules: b.rules, characters: b.characters.map((x) => ({ id: x.id, name: x.name, about: x.about })), chaptersSoFar: earlier.map(synopsis) });

async function writeScript(b: Bible, m: Making, earlier: Chapter[], say: Ask): Promise<void> {
  while (true) {
    if (existsSync(stopFile)) throw new Working('stop requested');
    if (m.tries >= SCRIPT_TRIES) throw new Blocked(`the script was not accepted in ${SCRIPT_TRIES} tries: ${(m.notes ?? []).join('; ').slice(0, 300)}`);
    const again = m.chapter && m.notes?.length ? `\n\nYour last version was not accepted. Keep what works and fix exactly these points, then give the whole chapter again:\n- ${m.notes.join('\n- ')}\n\nLast version:\n${JSON.stringify(m.chapter)}` : '';
    const s = await say('You write a serial manga in Japanese and direct its pictures.', [{ text: `Write chapter ${m.number} of this series.\n\n${storySoFar(b, earlier)}\n\nThe chapter tells one complete small story within the rules of the world: one lost thing, one person with a small reason. Vary it from the chapters so far: another kind of lost thing, another shape of story, another turn, and let what happened before leave traces. Tsumugi's work is repairing; what she repairs need not be a machine. Three minutes are short: keep the clock running. Do not repeat phrases of earlier chapters more than once as an echo.\n\n${RULES}\n\nFirst put a plan of a few sentences into "plan": the lost thing, whose it is, what is not obvious, what changes, the last line.${again}` }], SCRIPT, { effort: 'high' });
    const c = chapterOf(b, m.number, s); m.tries++; m.chapter = c;
    let notes = makerFindings(b, c, earlier);
    if (!notes.length) {
      const r = await say('You are a strict editor of a manga magazine. You did not write this script.', [{ text: `Read this script for a manga chapter as a reader who knows only the earlier chapters. Judge whether it may be drawn. Check: does the story hold together and follow from panel to panel without explanation; is what happens clear from pictures and words; does it break the world's rules or contradict earlier chapters; is the Japanese natural for each speaker (no translated or machine-like phrasing, no wrong word); is any line attached to the wrong speaker; is it more than a copy of an earlier chapter; is it right for readers from 10 up; can each picture be drawn by an image model that knows only its shot text and draws at most one character. "serious" means a reader would be confused, bored by a repeat, or put off. Matters of taste are not serious.\n\n${storySoFar(b, earlier)}\n\nThe new chapter:\n${JSON.stringify(c)}` }], obj({ summary: str, problems: list(obj({ where: str, serious: { type: 'boolean' }, why: str, better: str })) }), { effort: 'high' });
      const serious = r.problems.filter((x: any) => x.serious);
      m.scriptReview = r.summary; m.notes = notes = serious.map((x: any) => `${x.where}: ${x.why} (${x.better})`);
      if (!serious.length) { m.step = 'board'; m.history.push(`script accepted after ${m.tries} tries`); store(makingFile, m); log(`${m.id}: script accepted: ${c.title}`); return; }
    }
    m.notes = notes; m.history.push(`script try ${m.tries}: ${notes.length} points`); store(makingFile, m); log(`${m.id}: script try ${m.tries}: ${notes.length} points to fix`);
  }
}

// ---- Storyboard ------------------------------------------------------------------------------------------------
/** Puts every shot into the words the picture model knows, and names what has to be seen in it. */
async function board(b: Bible, m: Making, say: Ask): Promise<void> {
  const c = m.chapter!, r = await say('You turn manga scripts into prompts for an anime picture model (Animagine XL 4.0) and know from experience what it draws well.', [{ text: `Rewrite the shot of every panel of this chapter so that the model draws what the story needs at the first try. Keep what happens, the expression and the rhythm of near and far.
- ${TAGS}
- 20 to 300 characters per shot, comma separated tags, the subject of the panel first. Panels with a character: expression and gesture, how close (portrait, upper body, cowboy shot, full body), direction (from front, from side, from behind, from above), then at most two or three simple things of the place. The fixed look (hair, clothes, age) is added by itself: do not write it.
- Panels without a character start with "no humans" and then the one thing or landscape, heavy and plain: "no humans, (stuffed whale:1.4), stuffed animal, on table, simple background". For scenery name the parts: "no humans, scenery, (lighthouse:1.3), ocean, night sky, starry sky, light beam". No tilted views, no close-ups of parts, no reflections.
- Decide first for everything that comes back (the lost thing, a ship, a door, a tool) one kind, shape and shade in three or four tags, and use exactly these in every panel with it: one cruise ship stays a cruise ship. Where the script only half shows the lost thing, show it whole. A character who carries it still holds it in the next panel, and the moment it changes hands is shown. When a character holds it: "holding stuffed animal, (stuffed whale:1.3)".
- Leave free, quiet space where the balloons go when a panel has much text.
- needs: up to 3 Danbooru tags of things that must be seen for the panel to work and that a tagger can recognise, "boat|ship" when either is enough, "whale|stuffed animal|stuffed toy" for a toy whale. Empty when only the character matters. Never the character's own look.
- Every panel once, no shot twice.

${JSON.stringify({ title: c.title, pages: c.pages.map((p, i) => ({ page: i + 1, panels: p.panels.map((q, n) => ({ panel: n + 1, cast: q.cast, shot: q.shot, words: q.balloons?.map((t) => t.text.replace(/\n/g, '')), sounds: q.sfx?.map((f) => f.text) })) })) })}` }], obj({ panels: list(obj({ page: { type: 'integer' }, panel: { type: 'integer' }, shot: str, needs: list(str) })) }), { effort: 'high' });
  let n = 0;
  for (const x of r.panels) {
    const q = c.pages[x.page - 1]?.panels[x.panel - 1]; if (!q) continue;
    const before = structuredClone(q); q.shot = String(x.shot).trim(); if (x.needs.length) q.needs = x.needs; else delete q.needs;
    if (scriptFindings(b, c).length) c.pages[x.page - 1]!.panels[x.panel - 1] = before; else n++;
  }
  m.step = 'pages'; m.from = {}; m.refused = {}; m.history.push(`storyboard: ${n} shots`); store(makingFile, m); log(`${m.id}: storyboard: ${n} shots`);
}

// ---- Pages -----------------------------------------------------------------------------------------------------
export interface Fix { panel: number; serious: boolean; why: string; fix: 'redraw' | 'shot' | 'words' | 'move'; shot: string; needs?: string[]; words: string; balloon: number; x: number; y: number }
const FIXES = obj({ problems: list(obj({ panel: { type: 'integer' }, serious: { type: 'boolean' }, why: str, fix: { type: 'string', enum: ['redraw', 'shot', 'words', 'move'] }, shot: str, needs: list(str), words: str, balloon: { type: 'integer' }, x: { type: 'number' }, y: { type: 'number' } })) });
const HOW = `${TAGS}
For each problem choose one fix:
- "redraw": the shot text is right, this drawing is not. Another one is drawn.
- "shot": the shot text leads the model astray. Give a better one in "shot" (English image tags, 20 to 300 characters, no hair, clothes or age, one character at most, "no humans" when nobody is in it), and in "needs" up to 3 Danbooru tags of things that must be seen ("boat|ship" is met by either).
- "words": give the whole new text of the balloon in "words" and its number, from 1, in "balloon" (Japanese, at most 32 characters, lines of at most 9 characters broken with a newline).
- "move": the balloon hides something that matters. Give its number in "balloon" and the new centre in "x" and "y", 0 to 1 within the panel from its top left corner.
Leave fields that do not apply as "" or 0.`;

/** Applies what a reviewer asked for. Returns how many things changed; a fix that breaks a rule is not applied. */
export function applyFixes(b: Bible, m: Making, page: number, fixes: Fix[], used: Record<string, number>): number {
  let n = 0;
  for (const f of fixes.filter((x) => x.serious)) {
    const q = m.chapter!.pages[page]?.panels[f.panel - 1], key = `${page + 1}-${f.panel}`; if (!q) continue;
    const before = structuredClone(q), balloon = q.balloons?.[f.balloon - 1];
    // Text keeps clear of faces, so a move is only a wish. When it did not help once, another drawing has to.
    let kind = f.fix; if (kind === 'move' && m.refused[key]?.some((w) => w.startsWith('balloon moved: '))) kind = 'redraw';
    if (kind === 'redraw' && (m.refused[key]?.length ?? 0) >= SAME_PANEL && f.shot.trim().length >= 20) kind = 'shot';
    if (kind === 'shot' && f.shot.trim()) { q.shot = f.shot.trim(); if (f.needs?.length) q.needs = f.needs; else delete q.needs; if (/\bno humans\b/.test(q.shot)) q.cast = []; }
    else if (kind === 'words' && balloon && f.words.trim()) (balloon as any).text = f.words.trim();
    else if (kind === 'move' && balloon) (balloon as any).at = [Math.min(0.95, Math.max(0.05, f.x)), Math.min(0.95, Math.max(0.05, f.y))];
    else if (kind !== 'redraw' && kind !== 'shot') continue;
    if (scriptFindings(b, m.chapter!).length) { m.chapter!.pages[page]!.panels[f.panel - 1] = before; if (kind !== 'shot') continue; kind = 'redraw'; }
    if (kind === 'shot') m.from[key] = 0; else if (kind === 'redraw') m.from[key] = (used[key] ?? m.from[key] ?? 0) + 1;
    if (kind !== 'words') (m.refused[key] ??= []).push(`${kind === 'move' ? 'balloon moved: ' : ''}${f.why.slice(0, 200)}`);
    if (kind === 'shot' || kind === 'redraw') { delete m.picks?.[key]; if (m.refused[key]!.length >= 2) (m.choose ??= {})[key] = CHOICES; }
    n++; m.history.push(`round ${m.round} ${key} ${kind}: ${f.why.slice(0, 160)}`);
  }
  return n;
}
const image = (f: string): Part => ({ image: readFileSync(f), type: f.endsWith('.jpg') ? 'image/jpeg' : 'image/webp' });
const looks = (who: string[]): Part[] => who.flatMap((id) => [{ text: `The fixed look of ${id}: ${LOOKS.characters[id]!.look}` }, image(join(P.series, LOOKS.characters[id]!.picture))]);
const JUDGE = `Report only what a reader would notice at reading size. "serious" is: a character who does not match the fixed look (another scarf pattern, a white or grey coat, dark skin, no glasses on Tsumugi, another age); a broken body, hand or face; two of the same person; an object the story needs that is missing or wrong; a picture that contradicts the words or the shot; drawn letters or signatures; text that hides a face or the thing the panel is about; text that cannot be read or stands with the wrong speaker; anything not fit for readers from 10 up. Style, small background oddities and matters of taste are not serious.`;

async function reviewPage(c: Chapter, i: number, file: string, m: Making, say: Ask): Promise<Fix[]> {
  const p = c.pages[i]!, who = [...new Set(p.panels.flatMap((q) => q.cast))], old = Object.entries(m.refused).filter(([k]) => k.startsWith(`${i + 1}-`));
  const r = await say('You check finished manga pages before they are printed. You did not make them.', [...looks(who), { text: `Page ${i + 1} of ${c.pages.length} of "${c.title}". It reads from right to left; panels are numbered in reading order. What it should show:\n${JSON.stringify(p.panels.map((q, n) => ({ panel: n + 1, cast: q.cast, shot: q.shot, needs: q.needs, balloons: q.balloons?.map((t) => ({ kind: t.kind, from: t.from, text: t.text })), sounds: q.sfx?.map((f) => f.text) })))}\nThe page before: ${i ? JSON.stringify(synopsis({ ...c, pages: [c.pages[i - 1]!] }).pages[0]) : 'none'}${old.length ? `\nRefused before, by panel: ${JSON.stringify(Object.fromEntries(old))}. If a panel keeps failing for the same reason, give an easier shot instead of another redraw.` : ''}${Object.keys(m.picks ?? {}).filter((k) => k.startsWith(`${i + 1}-`)).map((k) => `\nPanel ${k.split('-')[1]} was chosen as the best of several drawings. It is serious only if a reader would misunderstand the story or see something broken.`).join('')}` }, image(file), ...(i ? [{ text: 'The title page, only to compare: if it shows the lost thing, it must be the same thing on this page.' }, image(join(dirname(file), '1.webp'))] : []), { text: `${JUDGE}\n\n${HOW}` }], FIXES);
  return r.problems;
}
/** Several drawings of one panel side by side: which one goes into the page? 0 when none will do. */
async function pickDrawing(c: Chapter, key: string, files: string[], title: string, m: Making, say: Ask): Promise<{ best: number; fix: Fix }> {
  const [page, panel] = key.split('-').map(Number) as [number, number], q = c.pages[page - 1]!.panels[panel - 1]!;
  // The words that already gave a good drawing of the same thing are the best start for another one.
  const worked = c.pages.flatMap((p, i) => p.panels.filter((x, n) => `${i + 1}-${n + 1}` !== key && !m.choose?.[`${i + 1}-${n + 1}`] && x.cast.length === q.cast.length && x.needs?.[0]?.split('|').some((t) => q.needs?.[0]?.split('|').includes(t))).map((x) => x.shot));
  const r = await say('You choose drawings for a manga. You did not make them.', [...looks(q.cast), ...(page > 1 && existsSync(title) ? [{ text: 'The title page. If it shows the lost thing, the drawing must show the same thing.' }, image(title)] : []), { text: `Page ${page}, panel ${panel} of "${c.title}" should show:\n${JSON.stringify({ cast: q.cast, shot: q.shot, needs: q.needs, words: q.balloons?.map((t) => t.text) })}\nThe panels around it: ${JSON.stringify(c.pages[page - 1]!.panels.map((x) => ({ shot: x.shot, words: x.balloons?.map((t) => t.text) })))}\nEarlier drawings were refused for: ${JSON.stringify(m.refused[key] ?? [])}\n${files.length} drawings follow. They are printed in black and white, so colour does not matter.` }, ...files.flatMap((f, i): Part[] => [{ text: `Drawing ${i + 1}` }, image(f)]), { text: `Give the number of the one that a reader understands best and that has no serious fault, in "best". ${JUDGE}\nIf all have a serious fault, answer 0, say why in "why", and give a better shot for the picture model in "shot" (English image tags, 20 to 300 characters, no hair, clothes or age, one character at most, "no humans" when nobody is in it) with up to 3 Danbooru tags in "needs".${worked.length ? ` These shots gave good drawings of the same thing in other panels; keep their words for it and change only what is around it: ${JSON.stringify(worked)}` : ''} Otherwise leave these empty.` }], obj({ best: { type: 'integer' }, why: str, shot: str, needs: list(str) }));
  return { best: r.best >= 1 && r.best <= files.length ? r.best : 0, fix: { panel, serious: true, why: r.why, fix: r.shot.trim() ? 'shot' : 'redraw', shot: r.shot, needs: r.needs, words: '', balloon: 0, x: 0, y: 0 } };
}
/** The last look: the whole chapter in order, by a reader who has not seen it. */
async function readChapter(c: Chapter, dir: string, m: Making, say: Ask): Promise<{ notes: string; pages: Map<number, Fix[]> }> {
  const small = join(dir, 'reading'); mkdirSync(small, { recursive: true });
  await Promise.all(c.pages.map((_, i) => run('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1300', join(dir, 'pages', `${i + 1}.webp`), '--out', join(small, `${i + 1}.jpg`)])));
  const problems = structuredClone(FIXES) as any; problems.properties.problems.items.properties.page = { type: 'integer' }; problems.properties.problems.items.required.push('page'); problems.properties.notes = str; problems.required.push('notes');
  const who = [...new Set(c.pages.flatMap((p) => p.panels.flatMap((q) => q.cast)))];
  const r = await say('You read a finished manga chapter once more before it is published. You did not make it.', [...looks(who), { text: `The chapter "${c.title}", ${c.pages.length} pages, right to left. Read it in order.` }, ...c.pages.flatMap((_, i): Part[] => [{ text: `Page ${i + 1}` }, image(join(small, `${i + 1}.jpg`))]), { text: `First: can it be followed, do people and important things stay the same from page to page, is every line right and natural Japanese? Put a short verdict into "notes". ${JUDGE} A thing that changes its shape from panel to panel so that a reader takes it for another thing is serious as well.${Object.keys(m.picks ?? {}).length ? ` These panels were already chosen as the best of several drawings and are serious only if a reader would misunderstand the story or see something broken: ${Object.keys(m.picks!).join(', ')}.` : ''}\n\n${HOW}\nThe script, for the panel numbers:\n${JSON.stringify(c.pages.map((p, i) => ({ page: i + 1, panels: p.panels.map((q, n) => ({ panel: n + 1, cast: q.cast, shot: q.shot, balloons: q.balloons?.map((t) => t.text) })) })))}` }], problems, { effort: 'high' });
  const pages = new Map<number, Fix[]>(); for (const f of r.problems.filter((x: any) => x.serious)) pages.set(f.page, [...(pages.get(f.page) ?? []), f]);
  return { notes: r.notes, pages };
}
/** A few at a time, in order. */
async function each<T, R>(all: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> { const out: R[] = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < all.length) { const k = i++; out[k] = await f(all[k]!); } })); return out; }

async function makePages(base: Bible, m: Making, say: Ask): Promise<void> {
  const b = bibleFor(base, m.number), dir = join(P.state, 'chapters', m.id), keep = () => store(makingFile, m);
  while (true) {
    if (existsSync(stopFile)) throw new Working('stop requested');
    if (m.round >= PAGE_ROUNDS) throw new Blocked(`pages were not accepted in ${PAGE_ROUNDS} rounds; the last points: ${m.history.slice(-3).join(' | ')}`);
    const c = m.chapter!, order = { choose: m.choose ?? {}, picks: m.picks ?? {} }, ticket = sha256(JSON.stringify([c, b, m.from, order])).slice(0, 16), r = await studio(m.id, b, c, { round: 0, from: m.from, order, ticket });
    if (r.outcome === 'choose') {
      const byKey = [...new Set(r.choices!.map((x) => x.key))].map((k) => [k, r.choices!.filter((x) => x.key === k)] as const), small = join(dir, 'choosing'); mkdirSync(small, { recursive: true });
      const picked = await each(byKey, 3, async ([key, list]) => {
        const files = await Promise.all(list.map(async (x) => { const out = join(small, `${key}-a${x.attempt}.jpg`); await run('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '900', join(dir, x.file), '--out', out]); return out; }));
        return { key, list, a: await pickDrawing(c, key, files, join(dir, 'pages/1.webp'), m, say) };
      });
      const none = picked.filter((x) => !x.a.best);
      for (const { key, list, a } of picked) {
        delete m.choose![key];
        if (a.best) { const n = list[a.best - 1]!.attempt; (m.picks ??= {})[key] = n; m.from[key] = n; m.history.push(`round ${m.round} ${key} chosen: drawing ${a.best} of ${list.length}`); }
        else applyFixes(b, m, Number(key.split('-')[0]) - 1, [a.fix], { [key]: list.at(-1)!.attempt });
      }
      if (none.length) m.round++;
      keep(); log(`${m.id}: chose ${picked.length - none.length} of ${picked.length} panels${none.length ? `; no good drawing of ${none.map((x) => x.key).join(', ')}` : ''}`);
      continue;
    }
    if (r.outcome === 'blocked') {
      // Either the tagger refused every drawing of a panel, or the layout report found something on a page.
      const found = [...r.detail.matchAll(/page (\d+)(?: panel (\d+))?: ([^;]+)/g)].map((x) => ({ page: Number(x[1]), panel: Number(x[2] ?? 0), why: x[3]! })), pages = [...new Set(found.map((f) => f.page))];
      if (!pages.length) throw new Blocked(r.detail);
      let n = 0;
      for (const page of pages) {
        const p = c.pages[page - 1]!, a = await say('You direct the pictures and the lettering of a manga.', [{ text: `A check held back page ${page}. Findings: ${JSON.stringify(found.filter((f) => f.page === page))}. "after 5 drawings" means that no drawing passed: the shot needs to be simpler or clearer for an image model (say what is seen, "upper body, from front", a plain background). For text that covers a face, shorten the words or ask for a looser shot with free space. "not Tsumugi", "not Kai" and "not Gen" mean that the character could not be recognised.\n${JSON.stringify(p.panels.map((q, i) => ({ panel: i + 1, ...q })))}\nMark every fix as serious.\n\n${HOW}` }], FIXES);
        // After five refused drawings the next ones start behind them.
        n += applyFixes(b, m, page - 1, a.problems, Object.fromEntries(found.filter((f) => /after \d+ drawings/.test(f.why)).map((f) => [`${f.page}-${f.panel}`, (m.from[`${f.page}-${f.panel}`] ?? 0) + 4])));
      }
      m.round++; keep(); log(`${m.id}: round ${m.round}: ${r.detail.slice(0, 200)}; ${n} fixes`);
      if (!n) throw new Blocked(r.detail);
      continue;
    }
    const report = load<any>(join(dir, 'report.json')), used = Object.fromEntries(report.pictures.map((p: any) => [p.key, p.attempt])), shas: string[] = report.pages.map((p: any) => p.sha256);
    const open = shas.map((s, i) => ({ s, i })).filter(({ s }) => !m.accepted[s]);
    const found = await each(open, 3, async ({ s, i }) => { const f = (await reviewPage(c, i, join(dir, 'pages', `${i + 1}.webp`), m, say)).filter((x) => x.serious); if (!f.length) { m.accepted[s] = `page ${i + 1}, round ${m.round}`; keep(); } return { i, f }; });
    let n = 0, wrong = found.filter((x) => x.f.length);
    if (!wrong.length) {
      const last = await readChapter(c, dir, m, say);
      if (!last.pages.size) {
        const made: Made = { chapterId: m.id, chapterSha256: '', pages: shas, review: { by: `${MODEL}, separate sessions for script, pages and the whole chapter`, at: new Date().toISOString(), accepted: true, notes: last.notes }, rounds: m.round + 1 };
        store(join(P.state, 'chapters', `${m.id}.json`), c); made.chapterSha256 = sha256(readFileSync(chapterFile(m.id))); store(madeFile(m.id), made);
        m.history.push(`accepted: ${last.notes}`); keep(); store(join(dir, 'making.json'), m); log(`${m.id}: accepted after ${made.rounds} rounds: ${last.notes}`); return;
      }
      wrong = [...last.pages].map(([page, f]) => ({ i: page - 1, f }));
    }
    for (const w of wrong) { delete m.accepted[shas[w.i]!]; n += applyFixes(b, m, w.i, w.f, used); }
    m.round++; keep(); log(`${m.id}: round ${m.round}: ${wrong.map((w) => `page ${w.i + 1}: ${w.f.map((f) => `${f.panel} ${f.fix}`).join(', ')}`).join('; ')}`);
    if (!n) throw new Blocked(`a reviewer refused pages without a fix that keeps the rules: ${wrong.map((w) => `page ${w.i + 1}: ${w.f[0]!.why}`).join('; ')}`.slice(0, 500));
  }
}

// ---- The run ---------------------------------------------------------------------------------------------------
const last = () => { const f = join(P.state, 'state.json'), s: State | null = existsSync(f) ? load(f) : null; return s?.lastNumber ?? 0; };
export async function make(say: Ask = ask): Promise<'enough' | 'made' | 'waiting' | 'blocked' | 'failed'> {
  const b = load<Bible>(join(P.series, 'bible.json'));
  let made = false;
  while (true) {
    if (existsSync(stopFile)) { log('stopped'); return 'waiting'; }
    const stock = stockAfter(b.seriesId, last());
    if (stock.length >= STOCK) { if (made) log(`in stock: ${stock.join(', ')}`); return made ? 'made' : 'enough'; }
    const number = last() + stock.length + 1, id = `${b.seriesId}-${String(number).padStart(3, '0')}`;
    if (number < MADE_FROM) { log(`${id} comes from series/chapters, not from the maker`); return 'waiting'; }
    let m: Making | null = existsSync(makingFile) ? load(makingFile) : null;
    if (m?.id !== id) { m = { id, number, step: 'script', tries: 0, round: 0, startedAt: new Date().toISOString(), from: {}, refused: {}, accepted: {}, history: [] }; store(makingFile, m); }
    if (m.blocked) { log(`${id} is blocked: ${m.blocked}`); return 'blocked'; }
    const startedAt = new Date().toISOString();
    try {
      const earlier = Array.from({ length: number - 1 }, (_, i) => load<Chapter>(chapterFile(`${b.seriesId}-${String(i + 1).padStart(3, '0')}`)));
      if (m.step === 'script') await writeScript(b, m, earlier, say);
      if (m.step === 'board') await board(b, m, say);
      await makePages(b, m, say); made = true;
    } catch (e) {
      const why = (e as Error).message.slice(0, 500), outcome = e instanceof Blocked ? 'blocked' : e instanceof LimitReached || e instanceof Working ? 'waiting' : 'failed';
      if (outcome === 'blocked') m.blocked = why;
      m.history.push(`${outcome}: ${why}`); store(makingFile, m); log(`${id}: ${outcome}: ${why}`);
      appendFileSync(join(P.state, 'maker.jsonl'), `${JSON.stringify({ id, startedAt, finishedAt: new Date().toISOString(), outcome, detail: why })}\n`);
      return outcome;
    }
    appendFileSync(join(P.state, 'maker.jsonl'), `${JSON.stringify({ id, startedAt, finishedAt: new Date().toISOString(), outcome: 'made', detail: m.history.at(-1) })}\n`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const cmd = process.argv[2]; mkdirSync(P.state, { recursive: true });
  const m = (): Making | null => (existsSync(makingFile) ? load(makingFile) : null);
  if (cmd === 'make') { const unlock = takeLock('maker.lock'); if (!unlock) process.exit(0); try { const r = await make(); process.exitCode = r === 'blocked' || r === 'failed' ? 1 : 0; } finally { unlock(); } }
  else if (cmd === 'status') { const x = m(), stock = stockAfter(load<Bible>(join(P.series, 'bible.json')).seriesId, last()); console.log(JSON.stringify({ stock, wanted: STOCK, making: x && !stock.includes(x.id) ? { id: x.id, step: x.step, tries: x.tries, round: x.round, title: x.chapter?.title, blocked: x.blocked ?? null, lastPoints: x.history.slice(-6) } : null }, null, 1)); }
  else if (cmd === 'resume') { const x = m(); if (!x) throw new Error('nothing is being made'); delete x.blocked; if (x.step === 'script') x.tries = 0; else { x.round = 0; x.refused = {}; x.choose = {}; } store(makingFile, x); console.log(`${x.id} goes on with the next run`); }
  else { console.error('usage: node maker.mts make | status | resume'); process.exit(2); }
}
