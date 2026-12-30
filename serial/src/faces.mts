/** Finds drawn faces, so that no text is put over one. YOLOv8 for anime faces (MIT), on gad's CPU. No network. */
import { createRequire } from 'node:module';
import type { FaceBox } from './compose.mts';

export const FACES = { model: 'deepghs/anime_face_detection face_detect_v1.4_s', revision: '784dc4c0bb692351ddcdbe6131a050b17d3025d5', license: 'MIT', sha256: '403b5bc93b6ff789b7d183418df4a1364049bac00c24acd927604a7ff6891483' } as const;
const N = 640, SURE = 0.3;

/** `dir` holds model.onnx; onnxruntime-node and sharp come from the tagger's folder. */
export async function openFaces(dir: string, modules: string): Promise<(file: string) => Promise<FaceBox[]>> {
  const req = createRequire(`${modules}/package.json`), ort: any = req('onnxruntime-node'), sharp: any = req('sharp');
  const model = await ort.InferenceSession.create(`${dir}/model.onnx`, { intraOpNumThreads: 6 });
  return async (file) => {
    const { width, height } = await sharp(file).metadata(), k = Math.max(width, height) / N;
    const raw: Buffer = await sharp(file).removeAlpha().toColourspace('srgb').resize(N, N, { fit: 'contain', position: 'left top', background: '#727272' }).raw().toBuffer();
    const x = new Float32Array(N * N * 3);
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = raw[i * 3 + c]! / 255;
    const o = (await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }))[model.outputNames[0]], n = o.dims[2] as number, v = o.data as Float32Array;
    const found = Array.from({ length: n }, (_, i) => ({ s: v[4 * n + i]!, w: v[2 * n + i]! * k, h: v[3 * n + i]! * k, x: (v[i]! - v[2 * n + i]! / 2) * k, y: (v[n + i]! - v[3 * n + i]! / 2) * k })).filter((f) => f.s > SURE).sort((a, b) => b.s - a.s);
    const kept: typeof found = [];
    for (const f of found) if (!kept.some((g) => { const a = Math.max(0, Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x)) * Math.max(0, Math.min(f.y + f.h, g.y + g.h) - Math.max(f.y, g.y)); return a > 0.4 * Math.min(f.w * f.h, g.w * g.h); })) kept.push(f);
    return kept.map((f) => [f.x / width, f.y / height, f.w / width, f.h / height].map((q) => +q.toFixed(4)) as unknown as FaceBox);
  };
}
