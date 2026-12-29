import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { panelJob } from '../src/comfy.mts';
import { LAYOUTS } from '../src/layouts.mts';
import { pageFindings, pictureFindings, scriptFindings } from '../src/quality.mts';
import { checkedPages, decide, emptyState, findPost, manifestBytes, postText } from '../src/run.mts';
import { rawCid, sha256 } from '../src/store.mts';
import type { Bible, Chapter } from '../src/types.mts';
import { columns, mayStart, planFor, shapePage, writeChapter } from '../src/writer.mts';

const at = (p: string) => JSON.parse(readFileSync(new URL(`../series/${p}`, import.meta.url), 'utf8'));
const b: Bible = at('bible.json'), one: Chapter = at('chapters/001.json'), copy = () => structuredClone(one);

test('chapter 1 passes the script check; the check refuses what must not be published', () => {
  assert.deepEqual(scriptFindings(b, one), []);
  const bad = (f: (c: Chapter) => void) => { const c = copy(); f(c); return scriptFindings(b, c).join(' '); };
  assert.match(bad((c) => { c.pages.splice(3); }), /needs 8 to 16 pages/);
  assert.match(bad((c) => { c.pages[1]!.panels[0]!.balloons![0]!.text = 'Hello'; }), /not allowed/);
  assert.match(bad((c) => { c.pages[1]!.panels[0]!.balloons![0]!.text = '銃を出せ'; }), /not allowed/);
  assert.match(bad((c) => { c.pages[1]!.panels[0]!.shot = 'a gun on the table, in the style of someone famous'; }), /not allowed/);
  assert.match(bad((c) => { c.pages[1]!.panels[1]!.cast = ['nobody']; }), /cast/);
  assert.match(bad((c) => { c.pages[2]!.panels.pop(); }), /needs 4/);
  assert.match(bad((c) => { c.pages[2] = structuredClone(c.pages[1]!); }), /same layout/);
});
test('the picture check finds the wrong person, drawn words and ratings', () => {
  const p = one.pages[1]!.panels[3]!, ok = { '1girl': 0.99, black_hair: 0.9, glasses: 0.95, general: 0.9 };
  assert.deepEqual(pictureFindings(p, ok), []);
  assert.deepEqual(pictureFindings(p, { ...ok, glasses: 0.1 }), ['not Tsumugi']);
  assert.ok(pictureFindings(p, { ...ok, speech_bubble: 0.8 }).includes('drawn words'));
  assert.ok(pictureFindings(p, { ...ok, questionable: 0.6 }).includes('rating'));
  assert.ok(pictureFindings(p, { ...ok, '2girls': 0.8 }).includes('more than one person'));
  assert.ok(pictureFindings(one.pages[1]!.panels[0]!, { '1girl': 0.9 }).length > 0);
});
test('the page check needs fonts, filled panels and balloons on the page', () => {
  const good = { fonts: 4, panels: [{ i: 0, sd: 50 }], balloons: [{ kind: 'speech', text: 'よし', size: 31, x: 20, y: 20, w: 90, h: 160 }] };
  assert.deepEqual(pageFindings(good, 0, 1), []);
  assert.equal(pageFindings({ ...good, fonts: 1 }, 0, 1).length, 1); assert.equal(pageFindings({ ...good, panels: [{ i: 0, sd: 2 }] }, 0, 1).length, 1);
  assert.equal(pageFindings({ ...good, balloons: [{ ...good.balloons[0], x: -40 }] }, 0, 1).length, 1); assert.equal(pageFindings({ error: 'x' }, 0, 1).length, 1);
});
test('a tick is stopped by the switch, resumes unfinished work first and starts at most one chapter a day', () => {
  const now = Date.parse('2027-01-02T00:00:00Z'), s = emptyState(), active = { id: 'x', step: 'post' as const, round: 0, startedAt: '' };
  assert.equal(decide({ ...s, active }, true, now, 'schedule'), 'stopped'); assert.equal(decide({ ...s, active }, false, now, 'schedule'), 'resume');
  assert.equal(decide({ active: { ...active, step: 'done' }, lastPublishedAt: '2027-01-01T20:00:00Z' }, false, now, 'schedule'), 'idle');
  assert.equal(decide({ active: null, lastPublishedAt: '2027-01-01T00:59:00Z' }, false, now, 'schedule'), 'new');
});
test('an existing post is found on any page of the account, by its exact link', async () => {
  const url = 'https://mangaka.itonami.app/c/sanpun-okure-001', pages: any = { '': { records: [{ uri: 'a', value: { text: `x ${url}0` } }], cursor: '2' }, 2: { records: [{ uri: 'b', value: { text: `題\n${url}` } }] } };
  assert.equal(await findPost(url, async (c) => pages[c ?? '']), 'b'); assert.equal(await findPost(url + '1', async (c) => pages[c ?? '']), null);
});
test('only pages that passed the check can be published', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mangaka-test-')), c = copy(); mkdirSync(join(dir, 'pages'));
  const pages = c.pages.map((_, i) => { const x = Buffer.from(`page ${i}`); writeFileSync(join(dir, 'pages', `${i + 1}.webp`), x); return { n: i + 1, sha256: sha256(x) }; });
  const report = (o: object) => writeFileSync(join(dir, 'report.json'), JSON.stringify({ chapterId: c.id, passed: true, findings: [], pages, pictures: [], ...o }));
  report({}); assert.equal(checkedPages(dir, c).length, c.pages.length);
  report({ passed: false }); assert.throws(() => checkedPages(dir, c), /quality report/);
  report({ chapterId: 'other' }); assert.throws(() => checkedPages(dir, c), /quality report/);
  report({}); writeFileSync(join(dir, 'pages/2.webp'), 'changed'); assert.throws(() => checkedPages(dir, c), /not the page/);
});
test('the hashed manifest is the same every time and says how the work was made', () => {
  const pages = one.pages.map(() => ({ cid: 'c', sha256: 's' })), m = () => manifestBytes(b, one, pages, { pictures: [] });
  assert.equal(sha256(m()), sha256(m())); assert.equal(JSON.parse(String(m())).aiGenerated, true); assert.match(String(m()), /RAIL.*OFL/);
  assert.equal(rawCid(Buffer.from('hello')), 'bafkreibm6jg3ux5qumhcn2b3flc3tyu6dmlb4xa7u5bf44yegnrjhc4yeq');
});
test('the post names the chapter, says AI and fits', () => { const t = postText(b, one); assert.match(t, /AI が生成/); assert.ok(t.endsWith('/c/sanpun-okure-001')); assert.ok([...t].length <= 300); });
test('drawing jobs are repeatable, and a new attempt has a new seed', () => {
  assert.deepEqual(panelJob(b, one, 1, 1, 0), panelJob(b, one, 1, 1, 0)); assert.notEqual(panelJob(b, one, 1, 1, 0).seed, panelJob(b, one, 1, 1, 1).seed);
});
test('six Murakumo slots stay free', () => { const r = (available: number) => ({ inference: { 'request-capacity': { available } } }); assert.deepEqual([mayStart(r(8)), mayStart(r(7)), mayStart(r(6)), mayStart(null)], [true, true, false, false]); });
test('dialogue is broken into short columns that do not start with a mark', () => {
  const t = columns('この傘は、三年前の夏に海で失くしたものなんだ！'); assert.ok(t.split('\n').every((l) => l.length <= 13 && !/^[、。!?]/.test(l)), t); assert.ok(!t.includes('！'));
});
test('a written chapter passes the same check, and a refused one is never returned', async () => {
  const beats = planFor(2).slice(1).map((_, i) => `出来事${i}`); let n = 0;
  const panel = (i: number) => ({ cast: i % 3 ? ['tsumugi'] : [], shot: `clock shop interior at night, view number ${n++}, lantern light`, balloons: [{ kind: 'speech', text: 'この傘、だれのだろう' }], sfx: i === 1 ? ['カチッ'] : [] });
  const ask = (ok: boolean) => async (_s: string, u: string) => u.includes('"beats"') ? { title: '雨の日の傘', logline: '失くした傘が、三分のあいだに帰ってくる。', cover: 'holding an old umbrella', beats } : u.includes('"problems"') ? { ok, problems: ['筋が通らない'] } : { panels: Array.from({ length: 5 }, (_, i) => panel(i)) };
  const c = await writeChapter(b, [one], ask(true)); assert.equal(c.id, 'sanpun-okure-002'); assert.deepEqual(scriptFindings(b, c), []);
  await assert.rejects(writeChapter(b, [one], ask(false)), /no script passed/);
});
test('every planned layout exists and none follows itself', () => { for (let n = 1; n < 7; n++) for (const [i, l] of planFor(n).entries()) { assert.ok(LAYOUTS[l]); assert.notEqual(l, planFor(n)[i - 1]); } assert.equal(shapePage('open4', null, b).panels.length, 0); });
