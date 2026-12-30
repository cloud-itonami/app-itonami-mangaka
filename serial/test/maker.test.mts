import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Making } from '../src/maker.mts';
import type { Bible, Chapter } from '../src/types.mts';

const state = mkdtempSync(join(tmpdir(), 'mangaka-maker-')); process.env.MANGAKA_STATE = state;
const { applyFixes, chapterOf, make, makerFindings } = await import('../src/maker.mts'), { panelJob } = await import('../src/comfy.mts'), { LOOKS, bibleFor } = await import('../src/looks.mts');
const { lookFindings, missingThings, seenThings } = await import('../src/quality.mts'), { ready, stockAfter, stocked } = await import('../src/run.mts'), { MAKER, plist } = await import('../src/install.mts'), { pageHtml } = await import('../src/compose.mts'), { sha256 } = await import('../src/store.mts');
const at = (p: string) => JSON.parse(readFileSync(new URL(`../series/${p}`, import.meta.url), 'utf8')), b: Bible = at('bible.json'), four: Chapter = at('chapters/004.json');
const five = (): Chapter => { const c = structuredClone(four); c.id = 'sanpun-okure-005'; c.number = 5; c.title = '五つめの話'; for (const p of c.pages) for (const q of p.panels) for (const t of q.balloons ?? []) if (t.kind !== 'caption') t.from = q.cast[0] ?? 'kai'; return c; };
const fix = (o: object) => ({ panel: 1, serious: true, why: 'w', fix: 'redraw', shot: '', words: '', balloon: 0, x: 0, y: 0, ...o }) as any;
const making = (): Making => ({ id: 'sanpun-okure-005', number: 5, step: 'pages', tries: 1, round: 0, startedAt: '', chapter: five(), from: {}, refused: {}, accepted: {}, history: [] });

test('the fixed looks start at chapter 5; the chapters before are drawn exactly as they were', () => {
  assert.equal(LOOKS.from, 5); assert.equal(bibleFor(b, 4), b); assert.deepEqual(panelJob(bibleFor(b, 4), four, 1, 1), panelJob(b, four, 1, 1));
  const kai = panelJob(bibleFor(b, 5), five(), 3, 0); assert.match(kai.positive, /black and white striped scarf:1\.25/); assert.match(kai.negative, /white coat/); assert.match(panelJob(bibleFor(b, 5), five(), 1, 2).positive, /pale skin/);
  assert.ok(!pageHtml(b, four, 1, ['a', 'b', 'c', 'd']).includes('"own"')); assert.match(pageHtml(b, five(), 1, ['a', 'b', 'c', 'd'], undefined, [[], [], [], []], true), /"own":true/);
});
test('a drawing in which a character looks different is refused', () => {
  const p = (who: string, shot = 'smile, upper body') => ({ cast: [who], shot });
  assert.deepEqual(lookFindings(p('gen'), { dark_skin: 0.4 }), ['Gen has dark skin']); assert.deepEqual(lookFindings(p('gen'), { dark_skin: 0.1 }), []);
  assert.deepEqual(lookFindings(p('kai'), { striped_scarf: 0.6, white_coat: 0.5 }), ['Kai wears another coat']); assert.deepEqual(lookFindings(p('kai'), { long_hair: 0.8, short_hair: 0.1 }), ['Kai has long hair']); assert.match(lookFindings(p('kai'), { plaid_scarf: 0.6, striped_scarf: 0.2 }).join(), /another scarf/);
  assert.deepEqual(lookFindings(p('kai'), {}), []); assert.deepEqual(lookFindings(p('kai'), { striped_scarf: 0.5 }), []);
});
test('a drawing without the thing the panel is about is refused', () => {
  const p = { cast: [], shot: 'x', needs: ['boat|ship', 'unheard of thing'] }, known = new Set(['boat', 'ship']);
  assert.equal(seenThings(p, { ship: 0.2, boat: 0.1 }), 0.2);
  assert.deepEqual(missingThings(p, {}, known), ['not seen: boat or ship']); assert.deepEqual(missingThings(p, { ship: 0.5 }, known), []); assert.deepEqual(missingThings({ cast: [], shot: 'x' }, {}, known), []);
});
test('the answer of the writer becomes a chapter that keeps the rules, or is sent back', () => {
  const s = { title: '題', logline: '話', pages: [{ layout: 'splash', panels: [{ cast: ['kai'], shot: 'x', balloons: [], sfx: [], fx: 'none' }] }, { layout: 'light3', panels: [{ cast: [], shot: 'y', balloons: [{ kind: 'speech', text: 'やあ', from: 'kai' }, { kind: 'caption', text: '夜', from: 'narration' }], sfx: [{ text: 'カッ', size: 'large' }], fx: 'flash' }] }] };
  const c = chapterOf(b, 5, s); assert.equal(c.id, 'sanpun-okure-005'); assert.equal(c.pages[0]!.title, true); assert.equal(c.pages[1]!.end, true); assert.equal(c.pages[1]!.panels[0]!.balloons![0]!.from, 'kai'); assert.equal(c.pages[1]!.panels[0]!.balloons![1]!.from, undefined); assert.equal(c.pages[0]!.panels[0]!.fx, undefined);
  assert.deepEqual(makerFindings(b, five(), [four]), []);
  const bad = (f: (c: Chapter) => void) => { const x = five(); f(x); return makerFindings(b, x, [four]).join(' | '); };
  assert.match(bad((x) => { x.title = four.title; }), /title is the one of chapter 4/); assert.match(bad((x) => { delete x.pages[1]!.panels[1]!.balloons![0]!.from; }), /nobody says/); assert.match(bad((x) => { x.pages[4]!.layout = 'splash'; }), /splash/); assert.match(bad((x) => { x.pages[1]!.panels[0]!.shot = 'a wide harbour town at night'; }), /no humans/);
});
test('a reviewer can ask for another drawing, another shot, other words or another place; a fix that breaks a rule is not taken', () => {
  const m = making(), q = m.chapter!.pages[1]!.panels[1]!;
  assert.equal(applyFixes(b, m, 1, [fix({ panel: 2 })], { '2-2': 3 }), 1); assert.equal(m.from['2-2'], 4);
  assert.equal(applyFixes(b, m, 1, [fix({ panel: 2, fix: 'shot', shot: 'smiling at the viewer, upper body, plain background' })], { '2-2': 4 }), 1); assert.equal(m.from['2-2'], 0); assert.match(q.shot, /smiling at the viewer/);
  assert.equal(applyFixes(b, m, 1, [fix({ panel: 2, fix: 'words', balloon: 1, words: 'よし、\nできた' })], {}), 1); assert.equal(m.chapter!.pages[1]!.panels[1]!.balloons![0]!.text, 'よし、\nできた');
  assert.equal(applyFixes(b, m, 1, [fix({ panel: 2, fix: 'words', balloon: 1, words: 'Hello' })], {}), 0); assert.equal(m.chapter!.pages[1]!.panels[1]!.balloons![0]!.text, 'よし、\nできた');
  assert.equal(applyFixes(b, m, 1, [fix({ panel: 2, fix: 'move', balloon: 1, x: 0.2, y: 2 })], {}), 1); assert.deepEqual(m.chapter!.pages[1]!.panels[1]!.balloons![0]!.at, [0.2, 0.95]);
  applyFixes(b, m, 1, [fix({ panel: 2, fix: 'move', balloon: 1, x: 0.4, y: 0.4 })], { '2-2': 1 }); assert.equal(m.from['2-2'], 2, 'a second move asks for another drawing'); assert.deepEqual(m.chapter!.pages[1]!.panels[1]!.balloons![0]!.at, [0.2, 0.95]);
  assert.equal(m.choose!['2-2'], 4, 'after two refusals several drawings are made to choose from');
  assert.equal(applyFixes(b, m, 1, [fix({ panel: 2, serious: false }), fix({ panel: 9 })], {}), 0);
  m.refused['2-2'] = ['a', 'b', 'c']; applyFixes(b, m, 1, [fix({ panel: 2, shot: 'laughing, eyes closed, portrait, plain background' })], { '2-2': 2 }); assert.match(m.chapter!.pages[1]!.panels[1]!.shot, /laughing/);
  applyFixes(b, m, 1, [fix({ panel: 2, fix: 'shot', shot: 'no humans, (ferry:1.3), harbor, calm ocean, wide shot' })], {}); assert.deepEqual(m.chapter!.pages[1]!.panels[1]!.cast, []);
});
test('only a chapter that was accepted, unchanged since, counts as stock', () => {
  assert.deepEqual(stockAfter(b.seriesId, 3), ['sanpun-okure-004']); assert.equal(ready('sanpun-okure-005'), false);
  const c = five(), dir = join(state, 'chapters', c.id); mkdirSync(join(dir, 'pages'), { recursive: true });
  const pages = c.pages.map((_, i) => { const f = `page ${i}`; writeFileSync(join(dir, 'pages', `${i + 1}.webp`), f); return { n: i + 1, sha256: sha256(f) }; });
  writeFileSync(join(state, 'chapters', `${c.id}.json`), JSON.stringify(c)); writeFileSync(join(dir, 'report.json'), JSON.stringify({ passed: true, findings: [], chapterId: c.id, pages, pictures: [] }));
  assert.throws(() => stocked(c.id), /not accepted by the maker/);
  const made = (o = {}) => writeFileSync(join(dir, 'made.json'), JSON.stringify({ chapterId: c.id, chapterSha256: sha256(JSON.stringify(c)), pages: pages.map((p) => p.sha256), review: { accepted: true }, ...o }));
  made({ review: { accepted: false } }); assert.equal(ready(c.id), false); made(); assert.deepEqual(stockAfter(b.seriesId, 3), ['sanpun-okure-004', c.id]);
  writeFileSync(join(dir, 'pages/3.webp'), 'another page'); assert.throws(() => stocked(c.id), /page 3 is not the page that was checked/); writeFileSync(join(dir, 'pages/3.webp'), 'page 2'); assert.equal(ready(c.id), true);
});
test('a script that is never accepted blocks the chapter, says why, and stays blocked until somebody resumes it', async () => {
  writeFileSync(join(state, 'state.json'), JSON.stringify({ active: null, lastPublishedAt: null, lastNumber: 5 })); let asked = 0;
  const say = async () => { asked++; return { plan: '', title: 'X', logline: 'Y', pages: [] }; };
  // The chapters told so far are read from the state folder, as on the host.
  assert.equal(await make(say as any), 'blocked'); assert.equal(asked, 6);
  const m = JSON.parse(readFileSync(join(state, 'making.json'), 'utf8')); assert.equal(m.id, 'sanpun-okure-006'); assert.match(m.blocked, /not accepted in 6 tries/);
  assert.equal(await make(say as any), 'blocked'); assert.equal(asked, 6); assert.equal(ready('sanpun-okure-006'), false);
  writeFileSync(join(state, 'STOP'), 'x'); assert.equal(await make(say as any), 'waiting');
});
test('the maker is scheduled on its own, a few times a day', () => {
  const p = plist('/usr/bin/node', MAKER); assert.match(p, /network\.awai\.mangaka\.maker/); assert.match(p, /maker\.mts<\/string><string>make/); assert.equal(p.match(/<key>Hour<\/key>/g)!.length, 4); assert.match(plist('/usr/bin/node'), /run\.mts<\/string><string>tick/);
});
