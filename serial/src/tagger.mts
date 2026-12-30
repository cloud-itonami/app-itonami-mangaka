/** Names what is visible in a picture with WD ViT Tagger v3 (Apache-2.0), on gad's CPU. No network. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

export const TAGGER = { model: 'SmilingWolf/wd-vit-tagger-v3', revision: '7f6b584d0bd3f55c4531f14ba3d4761b2bccdc0f', license: 'Apache-2.0' } as const;
export type Tags = Record<string, number>;

/** Every tag the tagger can give. */
export const vocabulary = (dir: string) => new Set(readFileSync(`${dir}/selected_tags.csv`, 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')[1]!));
/** `dir` holds model.onnx, selected_tags.csv and node_modules with onnxruntime-node and sharp. */
export async function openTagger(dir: string): Promise<(file: string) => Promise<Tags>> {
  const req = createRequire(`${dir}/package.json`), ort: any = req('onnxruntime-node'), sharp: any = req('sharp');
  const names = readFileSync(`${dir}/selected_tags.csv`, 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')[1]!);
  const model = await ort.InferenceSession.create(`${dir}/model.onnx`, { intraOpNumThreads: 6 }), S = 448;
  return async (file) => {
    const raw: Buffer = await sharp(file).flatten({ background: '#fff' }).resize(S, S, { fit: 'contain', background: '#fff' }).removeAlpha().raw().toBuffer();
    const x = new Float32Array(S * S * 3);
    for (let i = 0; i < S * S; i++) { x[i * 3] = raw[i * 3 + 2]!; x[i * 3 + 1] = raw[i * 3 + 1]!; x[i * 3 + 2] = raw[i * 3]!; }
    const out = (await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', x, [1, S, S, 3]) }))[model.outputNames[0]].data as Float32Array;
    return Object.fromEntries([...out].map((p, i) => [names[i]!, +p.toFixed(3)] as const).filter(([, p]) => p >= 0.15).sort((a, b) => b[1] - a[1]));
  };
}
