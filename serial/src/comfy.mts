/** Panel pictures from ComfyUI on gad (Animagine XL 4.0). One job at a time; an existing file is never drawn again. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { LAYOUTS, bbox, drawSize } from './layouts.mts';
import type { Bible, Chapter, Panel } from './types.mts';

export const CHECKPOINT = 'animagine-xl-4.0.safetensors';
const seedOf = (s: string) => parseInt(createHash('sha256').update(s).digest('hex').slice(0, 8), 16);

export function promptFor(b: Bible, p: Panel): string {
  const cast = p.cast.map((id) => {
    const c = b.characters.find((x) => x.id === id);
    if (!c) throw new Error(`unknown character ${id}`);
    return c.tags;
  });
  return [...cast, p.shot, b.style].join(', ');
}
export function panelJob(b: Bible, c: Chapter, pageIndex: number, panelIndex: number, attempt = 0) {
  const page = c.pages[pageIndex]!, panel = page.panels[panelIndex]!, poly = LAYOUTS[page.layout]![panelIndex]!;
  const [w, h] = drawSize(poly), box = bbox(poly);
  // Printed at 1.6 px per page unit; a picture that would be enlarged gets a second, larger drawing pass.
  const scale = Math.max((box.w * 1.6) / w, (box.h * 1.6) / h);
  const seed = attempt === 0 && panel.seed !== undefined ? panel.seed : seedOf(`${c.id}/${pageIndex}/${panelIndex}/${attempt}`);
  return { positive: promptFor(b, panel), negative: b.negative + (panel.cast.length ? '' : ', 1girl, 1boy, face'), w, h, seed, hires: scale > 1.15 };
}
export type PanelJob = ReturnType<typeof panelJob>;

export function graph(j: PanelJob, prefix: string) {
  const sampler = (latent: unknown, steps: number, denoise: number) => ({ class_type: 'KSampler', inputs: { model: ['1', 0], positive: ['2', 0], negative: ['3', 0], latent_image: latent, seed: j.seed, steps, cfg: 5.5, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise } });
  const up = (n: number) => Math.round((n * 1.4) / 8) * 8;
  return {
    '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: CHECKPOINT } },
    '2': { class_type: 'CLIPTextEncode', inputs: { clip: ['1', 1], text: j.positive } },
    '3': { class_type: 'CLIPTextEncode', inputs: { clip: ['1', 1], text: j.negative } },
    '4': { class_type: 'EmptyLatentImage', inputs: { width: j.w, height: j.h, batch_size: 1 } },
    '5': sampler(['4', 0], 26, 1),
    ...(j.hires ? { '8': { class_type: 'LatentUpscale', inputs: { samples: ['5', 0], upscale_method: 'bislerp', width: up(j.w), height: up(j.h), crop: 'disabled' } }, '9': sampler(['8', 0], 20, 0.52) } : {}),
    '6': { class_type: 'VAEDecode', inputs: { samples: [j.hires ? '9' : '5', 0], vae: ['1', 2] } },
    '7': { class_type: 'SaveImage', inputs: { images: ['6', 0], filename_prefix: prefix } },
  };
}
export async function draw(base: string, j: PanelJob, out: string, timeoutMs = 600_000): Promise<{ ms: number; reused: boolean }> {
  if (existsSync(out)) return { ms: 0, reused: true };
  const t0 = Date.now();
  const json = async (path: string, init?: RequestInit) => {
    const res = await fetch(base + path, { ...init, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`ComfyUI ${path.split('/')[1]}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    return res.json() as Promise<any>;
  };
  const { prompt_id } = await json('/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: graph(j, 'itonami-mangaka/panel') }) });
  while (Date.now() - t0 < timeoutMs) {
    const e = (await json(`/history/${prompt_id}`))[prompt_id];
    if (e?.status?.status_str === 'error') throw new Error('ComfyUI refused or failed the drawing');
    if (e?.status?.completed) {
      const i = e.outputs['7'].images[0];
      const res = await fetch(`${base}/view?${new URLSearchParams({ filename: i.filename, subfolder: i.subfolder, type: i.type })}`, { signal: AbortSignal.timeout(60_000) });
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!res.ok || bytes.subarray(1, 4).toString() !== 'PNG') throw new Error('ComfyUI returned no PNG');
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(`${out}.part`, bytes);
      renameSync(`${out}.part`, out);
      return { ms: Date.now() - t0, reused: false };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error('drawing timed out');
}
