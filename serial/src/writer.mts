/** Writes a chapter script with Qwen4 on the local Murakumo gateway: one request at a time, and only when more than six slots are free. */
import { scriptFindings } from './quality.mts';
import { LAYOUTS, LAYOUT_COUNTS, bbox } from './layouts.mts';
import type { Balloon, Bible, Chapter, Page, Panel } from './types.mts';

export const GATEWAY = 'http://127.0.0.1:18236/v1/chat/completions', READY = 'https://api.murakumo.cloud/ready?model=qwen4-35b-a3b';
export const KEEP_FREE = 6;
export type Ask = (system: string, user: string, maxTokens: number) => Promise<any>;

/** Six slots always stay free for the work that owns them. */
export const mayStart = (ready: any) => (ready?.inference?.['request-capacity']?.available ?? 0) > KEEP_FREE;
export const askQwen: Ask = async (system, user, max_tokens) => {
  for (let a = 0; ; a++) {
    const ready = await fetch(READY, { signal: AbortSignal.timeout(15_000) }).then((r) => r.json()).catch(() => null);
    if (mayStart(ready)) break;
    if (a >= 160) throw new Error(`Murakumo has no slot beyond the ${KEEP_FREE} that stay free`);
    await new Promise((r) => setTimeout(r, 15_000));
  }
  let last: unknown;
  for (let a = 0; a < 3; a++) {
    const res = await fetch(GATEWAY, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(240_000), body: JSON.stringify({ model: 'qwen4-35b-a3b', temperature: a ? 0.5 : 0.7, max_tokens, chat_template_kwargs: { enable_thinking: false }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
    if (!res.ok) { last = new Error(`Qwen4: HTTP ${res.status}`); await new Promise((r) => setTimeout(r, 10_000)); continue; }
    const text = String((await res.json() as any).choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '');
    try { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1).replace(/,\s*([\]}])/g, '$1')); } catch (e) { last = e; }
  }
  throw new Error(`Qwen4 gave no usable answer: ${(last as Error).message.slice(0, 120)}`);
};

/** Page plans: the layouts are chosen here, the model fills the panels. No layout follows itself. */
const PLANS = [
  ['splash', 'open4', 'talk4', 'hero3', 'run4', 'tall4', 'beats4', 'memory4', 'rapid5', 'light3', 'close4'],
  ['splash', 'talk4', 'open4', 'run4', 'hero3', 'beats4', 'tall4', 'rapid5', 'memory4', 'light3', 'close4'],
  ['splash', 'open4', 'beats4', 'talk4', 'tall4', 'hero3', 'memory4', 'run4', 'rapid5', 'light3', 'close4'],
] as const;
export const planFor = (n: number) => PLANS[(n - 1) % PLANS.length]!;

const words = new Intl.Segmenter('ja', { granularity: 'word' });
/** Breaks a line of dialogue into short vertical columns at word borders, keeping marks with the word before them. */
export function columns(text: string, max = 8): string {
  const flat = text.replace(/\s*\n\s*/g, '\n').normalize('NFKC').replace(/\.{2,}|[\u2025\u22ef]+|・{2,}/g, '……').replace(/[—–─]/g, '―').replace(/[~～]/g, '〜').replace(/["'“”‘’()（）\[\]*♡♥★☆,.:;：；]/g, '').replace(/[ 　]/g, '').replace(/[!！]/g, '!').replace(/[?？]/g, '?').replace(/。$/, '').trim();
  if (flat.includes('\n') && flat.split('\n').every((l) => l.length <= 13)) return flat;
  const parts: string[] = [];
  for (const { segment: s } of words.segment(flat.replaceAll('\n', ''))) {
    if (parts.length && (/^[、。…!?」』ー〜っゃゅょ]+$/.test(s) || /^(?:は|が|を|に|で|と|も|の|へ|ね|よ|な|だ|か|から|まで|て|た|です|ます|ない)$/.test(s))) parts[parts.length - 1] += s; else parts.push(s);
  }
  const lines: string[] = [];
  for (const p of parts) { const l = lines.at(-1); if (l !== undefined && l.length + p.length <= max && !/[。!?]$/.test(l)) lines[lines.length - 1] = l + p; else lines.push(p); }
  return lines.join('\n');
}

const SHAPE = `{"panels":[{"cast":["tsumugi"],"shot":"English image tags","balloons":[{"kind":"speech","text":"日本語"}],"sfx":["カチッ"],"fx":"focus"}]}`;
const system = (b: Bible) => `あなたは漫画「${b.title}」の脚本家です。返事は JSON だけにします。
世界: ${b.world}
決まり: ${b.rules.join(' ')}
人物: ${b.characters.map((c) => `${c.id}（${c.name}。${c.about}）`).join(' ')}
全年齢向け。日本語のせりふは話し言葉で短く。固有の作家名、既存の作品、実在の人物や場所は出しません。`;

/** Fits what the model returned to the page: fixed counts, line breaks, places for the sound effects. */
export function shapePage(layout: string, raw: any, b: Bible): Page {
  const known = new Set(b.characters.map((c) => c.id)), count = LAYOUT_COUNTS[layout]!;
  const panels = (Array.isArray(raw?.panels) ? raw.panels : []).slice(0, count).map((p: any, i: number): Panel => {
    const cast = (Array.isArray(p.cast) ? p.cast : []).filter((x: unknown): x is string => typeof x === 'string' && known.has(x)).slice(0, 1);
    let shot = String(p.shot ?? '').replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 380);
    if (!cast.length && !/no humans/.test(shot)) shot = `no humans, ${shot}`;
    if (cast.length) shot = shot.replace(/no humans,?\s*/g, '').replace(/\b[12]?\s?(?:girls?|boys?)\b,?\s*/g, '');
    const balloons = (Array.isArray(p.balloons) ? p.balloons : []).filter((t: any) => t?.text).slice(0, 2).map((t: any): Balloon => ({ kind: ['speech', 'shout', 'think', 'whisper', 'caption'].includes(t.kind) ? t.kind : 'speech', text: columns(String(t.text)) }));
    const box = bbox(LAYOUTS[layout]![i]!), wide = box.w > box.h;
    const sfx = (Array.isArray(p.sfx) ? p.sfx : []).slice(0, 1).map((t: any) => String(t?.text ?? t)).filter(Boolean).map((text: string) => ({ text, at: balloons.length > 1 ? [0.5, 0.8] as const : [0.28, 0.78] as const, size: Math.round(Math.min(150, (wide ? box.w * 0.62 : box.w * 0.8) / Math.max(2, text.length))), rotate: i % 2 ? -8 : 7 }));
    return { cast, shot, ...(balloons.length ? { balloons } : {}), ...(sfx.length ? { sfx } : {}), ...(['focus', 'speed', 'flash', 'gloom'].includes(p.fx) ? { fx: p.fx } : {}) };
  });
  return { layout, panels };
}

const dialogue = (c: Chapter) => c.pages.map((p, i) => `${i + 1}頁 ` + p.panels.map((q) => (q.balloons ?? []).map((t) => `${t.kind === 'caption' ? '地の文' : q.cast[0] ?? '声'}「${t.text.replaceAll('\n', '')}」`).join(' ')).filter(Boolean).join(' / ')).join('\n');

/** One full script that passes scriptFindings and the editor's read-through, or an error saying what kept failing. */
export async function writeChapter(b: Bible, earlier: Pick<Chapter, 'number' | 'title' | 'logline'>[], ask: Ask = askQwen, log: (s: string) => void = () => {}, draft: (c: Chapter) => void = () => {}): Promise<Chapter> {
  const number = Math.max(0, ...earlier.map((c) => c.number)) + 1, id = `${b.seriesId}-${String(number).padStart(3, '0')}`, plan = planFor(number), sys = system(b);
  let why = '';
  for (let round = 0; round < 3; round++) {
    const o = await ask(sys, `これまで: ${earlier.map((c) => `第${c.number}話「${c.title}」${c.logline}`).join(' ')}
第${number}話の筋を作ってください。失くしものを一つ選び、持ち主の小さな事情を決めます。前の話と違う失くしものにします。${why ? `\n前回の問題: ${why}` : ''}
{"title":"12字以内","logline":"70字以内","cover":"English image tags for the cover: tsumugi alone with the lost thing","beats":["${plan.length - 1}頁ぶん。各頁で起きること。最後は次の夜につながる静かな場面"]}`, 1600);
    const beats: string[] = Array.isArray(o.beats) ? o.beats.map(String) : [];
    if (beats.length < plan.length - 1) { why = `beats は ${plan.length - 1} 個`; continue; }
    const title = String(o.title ?? '').replace(/[「」\s]/g, ''), logline = String(o.logline ?? '').replace(/\s/g, '');
    if (earlier.some((c) => c.title === title)) { why = '題が前の話と同じ'; continue; }
    const pages: Page[] = [{ ...shapePage('splash', { panels: [{ cast: ['tsumugi'], shot: `${String(o.cover ?? '')}, full body, looking at viewer, lighthouse behind, wide sky` }] }, b), title: true }];
    let stuck = '';
    for (let i = 1; i < plan.length && !stuck; i++) {
      const layout = plan[i]!, count = LAYOUT_COUNTS[layout]!;
      let bad: string[] = [];
      for (let a = 0; a < 4; a++) {
        const raw = await ask(sys, `第${number}話「${title}」 ${logline}
全体の筋: ${beats.map((x, n) => `${n + 2}頁 ${x}`).join(' ')}
ここまでのせりふ:\n${dialogue({ id, number, title, logline, pages }) || 'なし'}
${i + 1}頁を書いてください。この頁の出来事: ${beats[i - 1]}
コマはちょうど ${count} 個。右上から左下の順。人物は一コマに一人（cast に id を一つ。人物のいないコマは cast を []）。${count > 3 ? '少なくとも一コマは人物のいない景色か物にします。' : ''}
shot は英語の絵の指示（構図、表情、動作、場所、光）。人物の髪や服は書きません。文字を描かせません。
balloons は一コマ 0〜2 個。kind は speech / shout / think / whisper / caption。一つ 24 字まで。
sfx は音がある時だけ、かなで一つ。fx は必要な時だけ focus / speed / flash / gloom。${bad.length ? `\n前回の問題: ${bad.join('; ')}` : ''}
形: ${SHAPE}`, 1500).catch((e) => ({ error: String(e) }));
        const page: Page = { ...shapePage(layout, raw, b), ...(i === plan.length - 1 ? { end: true } : {}) };
        bad = scriptFindings(b, { id, number, title, logline, pages: [...pages, page] }).filter((f) => f.startsWith(`page ${i + 1}`)).map((f) => f.replace(/^page \d+:? ?/, ''));
        if (raw?.error) bad.push('JSON になっていません');
        if (!bad.length) { pages.push(page); log(`page ${i + 1}/${plan.length}`); break; }
      }
      if (bad.length) stuck = `${i + 1}頁: ${bad.join('; ')}`;
    }
    const chapter: Chapter = { id, number, title, logline, pages };
    draft(chapter);
    const wrong = stuck ? [stuck] : scriptFindings(b, chapter);
    if (!wrong.length) {
      const v = await ask('あなたは少年漫画の編集者です。返事は JSON だけにします。', `次の話を通して読み、公開してよいか判断してください。見る点: 筋が通るか、日本語が自然か、人物の口調が決まりと合うか、全年齢向けか、既存の作品に似すぎないか。
決まり: ${b.rules.join(' ')}\n題: ${title}\n${logline}\n${dialogue(chapter)}\n{"ok":true,"problems":["直すべき大きな問題だけ"]}`, 700);
      log(`editor: ${JSON.stringify(v).slice(0, 300)}`);
      if (v?.ok === true) return chapter;
      wrong.push(...(Array.isArray(v?.problems) ? v.problems.map(String) : ['編集の確認を通りません']));
    }
    why = wrong.join('; ').slice(0, 500); log(`round ${round + 1} refused: ${why}`);
  }
  throw new Error(`no script passed the check: ${why}`);
}
