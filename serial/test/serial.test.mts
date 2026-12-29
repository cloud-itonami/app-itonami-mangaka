import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { panelJob } from '../src/comfy.mts';
import { pageFindings, pictureFindings, scriptFindings } from '../src/quality.mts';
import { checkedPages, decide, emptyState, findPost, manifestBytes, postText, runRows } from '../src/run.mts';
import { d1, rawCid, sha256 } from '../src/store.mts';
import type { Bible, Chapter } from '../src/types.mts';

const at = (p: string) => JSON.parse(readFileSync(new URL(`../series/${p}`, import.meta.url), 'utf8'));
const b: Bible = at('bible.json'), one: Chapter = at('chapters/001.json'), copy = () => structuredClone(one);

test('every chapter in stock passes the script check, and its picks name its own panels', () => {
  for (const f of readdirSync(new URL('../series/chapters', import.meta.url)).filter((x) => /^\d{3}\.json$/.test(x))) {
    const c: Chapter = at(`chapters/${f}`), keys = c.pages.flatMap((p, i) => p.panels.map((_, n) => `${i + 1}-${n + 1}`)), picks = new URL(`../series/chapters/${f.replace('.json', '.picks.json')}`, import.meta.url);
    assert.deepEqual(scriptFindings(b, c), []); assert.equal(c.id, `${b.seriesId}-${f.slice(0, 3)}`);
    if (existsSync(picks)) assert.deepEqual(Object.keys(JSON.parse(readFileSync(picks, 'utf8'))), keys);
  }
});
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
test('a tick is stopped by the switch, resumes unfinished work first and after the launch chapters starts one a week', () => {
  const now = Date.parse('2027-01-02T00:00:00Z'), s = emptyState(), active = { id: 'x', step: 'post' as const, round: 0, startedAt: '' };
  assert.equal(decide({ ...s, active }, true, now, 'schedule'), 'stopped'); assert.equal(decide({ ...s, active }, false, now, 'schedule'), 'resume');
  const done = (lastPublishedAt: string, lastNumber: number) => decide({ active: { ...active, step: 'done' }, lastPublishedAt, lastNumber }, false, now, 'schedule');
  assert.equal(done('2027-01-01T23:00:00Z', 2), 'new'); assert.equal(done('2027-01-01T20:00:00Z', 3), 'idle'); assert.equal(done('2026-12-26T00:59:00Z', 3), 'new');
});
test('the runner works when it is started through a link, as the schedule does', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mangaka-link-')), link = join(dir, 'current'), env = { ...process.env, MANGAKA_STATE: join(dir, 'state') };
  symlinkSync(fileURLToPath(new URL('../..', import.meta.url)), link);
  const go = (...a: string[]) => execFileSync(process.execPath, [join(link, 'serial/src/run.mts'), ...a], { encoding: 'utf8', env });
  assert.match(go('stop', 'test'), /stopped/); assert.equal(JSON.parse(go('status')).stopped, true); assert.match(go('start'), /started/); assert.equal(JSON.parse(go('status')).stopped, false);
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

test('a database call that hangs is tried once more, and a second hang is named', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mk-d1-')), tool = join(dir, 'wrangler'), seen = join(dir, 'seen');
  const fake = (hangs: number) => { writeFileSync(seen, ''); writeFileSync(tool, `#!/bin/sh\necho x >> '${seen}'\n[ $(wc -l < '${seen}') -le ${hangs} ] && exec sleep 60\necho 'note [{"results":[{"n":1}]}]' | cut -c6-\n`, { mode: 0o755 }); };
  fake(1); assert.deepEqual(await d1(tool, 'x', 4000).run('SELECT 1'), [{ n: 1 }]);
  fake(9); await assert.rejects(d1(tool, 'x', 500).run('SELECT 1'), /D1: no answer in 0.5 s/);
});

test('run rows are sent together and keep error text on this host', () => {
  const r = { trigger: 'schedule', started_at: 'a', finished_at: 'b', chapter_id: null }, sql = runRows([{ ...r, id: '1', outcome: 'failed', detail: 'script: /Users/x/secret path' }, { ...r, id: '2', outcome: 'waiting', detail: "it's" }]);
  assert.match(sql, /VALUES \('1', .*'script'\), \('2', .*'it''s'\) ON CONFLICT DO NOTHING;$/); assert.ok(!sql.includes('/Users'));
});
