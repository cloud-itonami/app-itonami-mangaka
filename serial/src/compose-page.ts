/** Runs in the browser: draws one finished page from window.PAGE and writes a layout report into #report. */
type P = [number, number];
interface In {
  polys: P[][]; images: string[]; panels: any[]; title: null | { series: string; chapter: string; number: string; note: string };
  end: boolean; avoid: boolean; scale: number; seed: number; faces: null | [number, number, number, number][][];
  letters: { horizontal: boolean; size: Record<string, number>; upper: boolean; maxLine: number; end: string };
}
declare const PAGE: In;
(async () => {
  const W = 1000, H = 1414, S = PAGE.scale, NS = 'http://www.w3.org/2000/svg';
  let s = PAGE.seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const canvas = document.querySelector('canvas')!, ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const svg = document.querySelector('svg')!, text = document.querySelector('#text') as HTMLElement;
  canvas.width = W * S; canvas.height = H * S;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const el = (n: string, a: Record<string, string | number>, parent: Element = svg) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); parent.appendChild(e); return e; };
  const box = (p: P[]) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
  const pts = (p: P[]) => p.map((q) => q.join(',')).join(' ');
  await Promise.all(['400 40px Dialogue', '400 40px Loud', '400 40px Sfx', '900 40px Caption'].map((f) => document.fonts.load(f, 'あア漢!')));
  const defs = el('defs', {});
  const faces: { panel: number; x: number; y: number; w: number; h: number }[] = [], across = PAGE.letters.horizontal, settled = across || PAGE.avoid;
  const report: any = { panels: [], balloons: [], fonts: [...document.fonts].filter((f) => f.status === 'loaded').length };

  // 1. Pictures, clipped to their panels and printed with a dot screen.
  for (const [i, poly] of PAGE.polys.entries()) {
    const p = PAGE.panels[i], b = box(poly), img = new Image();
    img.src = PAGE.images[i]!; await img.decode();
    const zoom = p.zoom ?? 1.02, k = Math.max(b.w / img.width, b.h / img.height) * zoom, [fx, fy] = p.focus ?? [0.5, 0.45];
    const dw = img.width * k, dh = img.height * k;
    const dx = b.x - Math.min(Math.max(fx * dw - b.w / 2, 0), dw - b.w), dy = b.y - Math.min(Math.max(fy * dh - b.h / 2, 0), dh - b.h);
    // Where the faces of the picture are on the page, as far as the panel shows them.
    for (const f of PAGE.faces?.[i] ?? []) {
      const l = dx + (p.flip ? 1 - f[0] - f[2] : f[0]) * dw, t = dy + f[1] * dh, x = Math.max(l, b.x, 0), y = Math.max(t, b.y, 0), w = Math.min(l + f[2] * dw, b.x + b.w, W) - x, h = Math.min(t + f[3] * dh, b.y + b.h, H) - y;
      if (w > 12 && h > 12) faces.push({ panel: i, x, y, w, h });
    }
    ctx.save(); ctx.beginPath(); poly.forEach((q, n) => (n ? ctx.lineTo(q[0] * S, q[1] * S) : ctx.moveTo(q[0] * S, q[1] * S))); ctx.closePath(); ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    if (p.flip) { ctx.translate((2 * dx + dw) * S, 0); ctx.scale(-1, 1); }
    ctx.drawImage(img, dx * S, dy * S, dw * S, dh * S); ctx.restore();
    const x0 = Math.max(0, Math.floor(b.x * S)), y0 = Math.max(0, Math.floor(b.y * S)), x1 = Math.min(canvas.width, Math.ceil((b.x + b.w) * S)), y1 = Math.min(canvas.height, Math.ceil((b.y + b.h) * S));
    const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0), a = d.data;
    let sum = 0, sq = 0, chroma = 0, dark = 0, light = 0; const n = a.length / 4;
    for (let q = 0; q < a.length; q += 4) {
      const r = a[q]!, g = a[q + 1]!, bl = a[q + 2]!, l = 0.299 * r + 0.587 * g + 0.114 * bl;
      sum += l; sq += l * l; chroma += Math.max(r, g, bl) - Math.min(r, g, bl); if (l < 50) dark++; if (l > 215) light++;
    }
    const mean = sum / n;
    report.panels.push({ i, mean: +mean.toFixed(1), sd: +Math.sqrt(sq / n - mean * mean).toFixed(1), chroma: +(chroma / n).toFixed(1), dark: +(dark / n).toFixed(3), light: +(light / n).toFixed(3) });
  }
  const all = ctx.getImageData(0, 0, canvas.width, canvas.height), px = all.data, period = 3.6 * S, c45 = Math.SQRT1_2;
  for (let y = 0, q = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++, q += 4) {
    let l = (0.299 * px[q]! + 0.587 * px[q + 1]! + 0.114 * px[q + 2]!) / 255;
    l = Math.min(1, Math.max(0, (l - 0.07) / 0.84)); // ink goes black, paper goes white
    const u = ((x + y) * c45 * 2 * Math.PI) / period, v = ((x - y) * c45 * 2 * Math.PI) / period;
    const dot = 0.5 + 0.25 * (Math.cos(u) + Math.cos(v)); // 45 degree screen
    const screened = Math.min(1, Math.max(0, (l - dot) * 3.2 + 0.5));
    const mid = Math.max(0, 1 - Math.abs(l - 0.55) / 0.42); // only mid greys become dots
    const o = Math.round(255 * (l * (1 - 0.5 * mid) + screened * 0.5 * mid));
    px[q] = px[q + 1] = px[q + 2] = o;
  }
  ctx.putImageData(all, 0, 0);

  // How busy each part of the page is, for balloons that have no fixed place.
  const busy = (cx: number, cy: number, w: number, h: number) => {
    const X = Math.max(1, Math.floor((cx - w / 2) * S)), Y = Math.max(1, Math.floor((cy - h / 2) * S)), X2 = Math.min(canvas.width - 2, (cx + w / 2) * S), Y2 = Math.min(canvas.height - 2, (cy + h / 2) * S);
    let e = 0, n = 0;
    for (let y = Y; y < Y2; y += 7) for (let x = X; x < X2; x += 7) { const q = (y * canvas.width + x) * 4; e += Math.abs(px[q]! - px[q + 28]! || 0) + Math.abs(px[q]! - px[q + canvas.width * 28]! || 0); n++; }
    return n ? e / n : 1e9;
  };

  const placed: { x: number; y: number; w: number; h: number }[] = [];
  for (const [i, poly] of PAGE.polys.entries()) {
    const p = PAGE.panels[i], b = box(poly), clip = `c${i}`;
    el('polygon', { points: pts(poly) }, el('clipPath', { id: clip }, defs));
    // 2. Effect lines.
    const g = el('g', { 'clip-path': `url(#${clip})` }), [fx, fy] = p.focus ?? [0.5, 0.5], cx = b.x + fx * b.w, cy = b.y + fy * b.h, R = Math.hypot(b.w, b.h);
    if (p.fx === 'focus' || p.fx === 'flash') for (let n = 0, N = 130; n < N; n++) {
      const a = ((n + rnd() * 0.8) / N) * 2 * Math.PI, inner = 0.40 + rnd() * 0.16, w = 0.004 + rnd() * 0.009;
      const ix = cx + Math.cos(a) * b.w * inner * 1.15, iy = cy + Math.sin(a) * b.h * inner * 1.15;
      el('polygon', { points: pts([[ix, iy], [cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R], [cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R]]), fill: p.fx === 'flash' || n % 4 === 0 ? '#fff' : '#000' }, g);
    }
    if (p.fx === 'speed') for (let n = 0; n < 60; n++) {
      const edge = rnd() < 0.5 ? rnd() * 0.24 : 1 - rnd() * 0.24, y = b.y + edge * b.h, len = b.w * (0.35 + rnd() * 0.6), x = b.x + rnd() * b.w * 0.7 - b.w * 0.1, t = 0.8 + rnd() * 2.6, slope = -0.07;
      el('polygon', { points: pts([[x, y], [x + len, y + len * slope - t / 2], [x + len, y + len * slope + t / 2]]), fill: n % 4 === 0 ? '#fff' : '#000' }, g);
    }
    if (p.fx === 'gloom') for (let x = b.x; x < b.x + b.w; x += 5) el('line', { x1: x, y1: b.y, x2: x, y2: b.y + b.h * (0.15 + rnd() * 0.3), stroke: '#000', 'stroke-width': 1.2 }, g);
    // 3. Panel border.
    if (!PAGE.title) el('polygon', { points: pts(poly), fill: 'none', stroke: '#000', 'stroke-width': 4.2, 'stroke-linejoin': 'miter' });
  }
  const div = (t: string, css: Partial<CSSStyleDeclaration>, cls: string) => {
    const d = document.createElement('div'); d.className = cls; Object.assign(d.style, css);
    for (const [n, line] of t.split('\n').entries()) {
      if (n) d.appendChild(document.createElement('br'));
      if (across) { d.append(line); continue; }
      for (const part of line.split(/(!\?|!!)/)) {
        if (part === '!?' || part === '!!') { const c = document.createElement('span'); c.className = 'tcy'; c.textContent = part; d.appendChild(c); } else d.append(part.replace(/!/g, '\uFF01').replace(/\?/g, '\uFF1F'));
      }
    }
    text.appendChild(d); return d;
  };
  // Text that is set across is wider than the original: it gets its own line breaks and its own place, as near to the
  // original place as it can be without covering a face, a sound effect or another balloon.
  type Rect = { x: number; y: number; w: number; h: number };
  const over = (a: Rect, c: Rect) => Math.max(0, Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x)) * Math.max(0, Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y));
  const inside = (poly: P[], x: number, y: number) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on; } return on; };
  const seenBox = (poly: P[]): Rect => { const b = box(poly), x = Math.max(b.x, 0), y = Math.max(b.y, 0); return { x, y, w: Math.min(b.x + b.w, W) - x, h: Math.min(b.y + b.h, H) - y }; };
  /** How much of a rectangle lies in the panel, 0..1. */
  const within = (poly: P[], r: Rect) => { let n = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (inside(poly, r.x + ((i + 0.5) / 8) * r.w, r.y + ((j + 0.5) / 8) * r.h)) n++; return n / 64; };
  const sounds: Rect[] = [];
  /** The best place for a w x h box in a panel, near (x0, y0). */
  const settle = (poly: P[], w: number, h: number, x0: number, y0: number, prev: Rect | null, need: number, quiet = 0) => {
    const v = seenBox(poly); let best = { x: x0, y: y0, cost: Infinity };
    for (let gy = 0; gy <= 24; gy++) for (let gx = 0; gx <= 24; gx++) {
      const x = v.x + w / 2 + 12 + (gx / 24) * Math.max(0, v.w - w - 24), y = v.y + h / 2 + 12 + (gy / 24) * Math.max(0, v.h - h - 24), r = { x: x - w / 2, y: y - h / 2, w, h };
      const out = Math.max(0, need - within(poly, r));
      let cost = Math.hypot(x - x0, y - y0) * 14 + out * 90_000;
      // The mouth, the beard and the hair count too, but less than the face itself.
      for (const f of faces) cost += over(r, f) * 9 + over(r, { x: f.x - f.w * 0.15, y: f.y - f.h * 0.25, w: f.w * 1.3, h: f.h * 1.6 }) * 2;
      for (const o of placed) cost += over(r, { x: o.x - o.w / 2, y: o.y - o.h / 2, w: o.w, h: o.h }) * 9;
      for (const o of sounds) cost += over(r, o) * 5;
      // Read from right to left and down: a later balloon is never to the right of and above an earlier one.
      if (prev && x > prev.x + prev.w / 2 && y < prev.y + prev.h) cost += 60_000;
      if (quiet && cost < best.cost) cost += busy(x, y, w, h) * quiet;
      if (cost < best.cost) best = { x, y, cost };
    }
    return best;
  };
  const words = (t: string) => (PAGE.letters.upper ? t.toUpperCase() : t).split(/\s+/).filter(Boolean);
  /** The most even way to break words into n lines. */
  const breaks = (list: string[], n: number, width: (s: string) => number): string[] | null => {
    if (n > list.length) return null;
    let best: { max: number; lines: string[] } | null = null;
    const go = (from: number, left: number, lines: string[], max: number) => {
      if (best && max >= best.max) return;
      if (left === 1) { const l = list.slice(from).join(' '); max = Math.max(max, width(l)); if (l.length <= PAGE.letters.maxLine && (!best || max < best.max)) best = { max, lines: [...lines, l] }; return; }
      for (let to = from + 1; to <= list.length - left + 1; to++) { const l = list.slice(from, to).join(' '); if (l.length > PAGE.letters.maxLine) break; go(to, left - 1, [...lines, l], Math.max(max, width(l))); }
    };
    go(0, n, [], 0); return (best as { lines: string[] } | null)?.lines ?? null;
  };
  // 4. Sound effects, under the balloons.
  if (settled) for (const [i, poly] of PAGE.polys.entries()) for (const f of PAGE.panels[i].sfx ?? []) {
    const b = box(poly), v = seenBox(poly), d = div(f.text, { left: '0', top: '0', fontSize: `${f.size}px`, transform: `translate(-50%,-50%) rotate(${f.rotate ?? 0}deg) skewX(-6deg)` }, `sfx${f.invert ? ' inv' : ''}`);
    let size = f.size, w = 0, h = 0, at = { x: 0, y: 0, cost: Infinity };
    for (let z = f.size; z >= Math.max(30, f.size * 0.55); z -= 4) {
      d.style.fontSize = `${z}px`; const r = d.getBoundingClientRect(), rw = r.width / S, rh = r.height / S;
      if (rw > v.w * 0.86 || rh > v.h * 0.5) continue;
      const o = settle(poly, rw, rh, b.x + f.at[0] * b.w, b.y + f.at[1] * b.h, null, 0.96); o.cost += (f.size - z) * 45;
      if (o.cost < at.cost) { at = o; size = z; w = rw; h = rh; }
    }
    d.style.fontSize = `${size}px`;
    d.style.left = `${at.x}px`; d.style.top = `${at.y}px`;
    const q = { x: at.x - w / 2, y: at.y - h / 2, w, h }; sounds.push(q);
    report.balloons.push({ panel: i, kind: 'sfx', text: f.text, size, ...q, inPanel: within(poly, q) });
  }
  else for (const [i, poly] of PAGE.polys.entries()) for (const f of PAGE.panels[i].sfx ?? []) {
    const b = box(poly), d = div(f.text, { left: `${b.x + f.at[0] * b.w}px`, top: `${b.y + f.at[1] * b.h}px`, fontSize: `${f.size}px`, transform: `translate(-50%,-50%) rotate(${f.rotate ?? 0}deg) skewX(-6deg)` }, `sfx${f.vertical ? ' v' : ''}${f.invert ? ' inv' : ''}`);
    const r = d.getBoundingClientRect(); report.balloons.push({ panel: i, kind: 'sfx', text: f.text, x: r.x / S, y: r.y / S, w: r.width / S, h: r.height / S });
  }
  // 5. Balloons and captions, set as type.
  for (const [i, poly] of PAGE.polys.entries()) for (const [bi, q] of (PAGE.panels[i].balloons ?? []).entries()) {
    const b = box(poly), caption = q.kind === 'caption', shape = (tw: number, th: number): P => (across ? (caption ? [tw + 30, th + 22] : [tw * 1.2 + 34, th * 1.34 + 26]) : caption ? [tw + 26, th + 28] : [tw * 1.28 + 34, th * 1.22 + 40]);
    let size: number = q.size ?? PAGE.letters.size[q.kind], lines: string = q.text, spot: { x: number; y: number; cost: number } | null = null;
    if (across) {
      const before = bi ? placed.at(-1)! : null, prev = before ? { x: before.x - before.w / 2, y: before.y - before.h / 2, w: before.w, h: before.h } : null, list = words(q.text), top = size, probe = div('', {}, `b ${q.kind}`);
      const x0 = q.at ? b.x + q.at[0] * b.w : b.x + b.w * 0.8, y0 = q.at ? b.y + q.at[1] * b.h : b.y + b.h * 0.25;
      for (let z = top; z >= top - 6; z -= 2) for (let n = 1; n <= 7; n++) {
        const font = getComputedStyle(probe); ctx.font = `${font.fontWeight} ${z}px ${font.fontFamily}`;
        const l = q.text.includes('\n') ? (n === 1 ? words(q.text) && (PAGE.letters.upper ? q.text.toUpperCase() : q.text).split('\n') : null) : breaks(list, n, (t) => ctx.measureText(t).width);
        if (!l) continue;
        probe.style.fontSize = `${z}px`; probe.replaceChildren(...l.flatMap((t, k) => (k ? [document.createElement('br'), t] : [t])));
        const [w, h] = shape(probe.offsetWidth, probe.offsetHeight), v = seenBox(poly);
        if (w > v.w - 16 || h > v.h - 16) continue;
        const o = settle(poly, w, h, x0, y0, prev, 0.9), cost = o.cost + w * h * 0.03 + Math.abs(Math.log(w / h / 1.25)) * 900 + (top - z) * 420;
        if (!spot || cost < spot.cost) { spot = { ...o, cost }; size = z; lines = l.join('\n'); }
      }
      probe.remove();
    }
    const d = div(lines, { fontSize: `${size}px` }, `b ${q.kind}`);
    if (PAGE.avoid && !across) {
      // Smaller type when that keeps the text off a face or inside its panel.
      const before = bi ? placed.at(-1)! : null, prev = before ? { x: before.x - before.w / 2, y: before.y - before.h / 2, w: before.w, h: before.h } : null, [px0, py0] = q.at ?? (bi ? [0.15, 0.6] : [0.85, 0.22]), top = size, v = seenBox(poly);
      for (let z = top; z >= Math.max(22, top - 8); z -= 2) {
        d.style.fontSize = `${z}px`; const [w, h] = shape(d.offsetWidth, d.offsetHeight), o = settle(poly, w, h, b.x + px0 * b.w, b.y + py0 * b.h, prev, 0.94, 40);
        const cost = o.cost + (top - z) * 420 + (w > v.w - 16 || h > v.h - 16 ? 1e6 : 0);
        if (!spot || cost < spot.cost) { spot = { ...o, cost }; size = z; }
      }
      d.style.fontSize = `${size}px`;
    }
    const tw = d.offsetWidth, th = d.offsetHeight, [w, h] = shape(tw, th);
    const fit = (x: number, y: number): P => [Math.min(Math.max(x, w / 2 + 14), W - w / 2 - 14), Math.min(Math.max(y, h / 2 + 14), H - h / 2 - 14)];
    const hits = (x: number, y: number) => placed.reduce((m, o) => m + Math.max(0, Math.min(x + w / 2, o.x + o.w / 2) - Math.max(x - w / 2, o.x - o.w / 2)) * Math.max(0, Math.min(y + h / 2, o.y + o.h / 2) - Math.max(y - h / 2, o.y - o.h / 2)), 0);
    let at: P;
    if (spot) at = [spot.x, spot.y];
    else if (q.at) at = fit(b.x + q.at[0] * b.w, b.y + q.at[1] * b.h);
    else {
      const mx = w / 2 + 12, my = h / 2 + 12, early = bi === 0;
      const xs = [b.x + b.w - mx, b.x + mx], ys = [b.y + my, b.y + b.h * 0.42, b.y + b.h - my];
      at = xs.flatMap((x, a) => ys.map((y, c) => { const f = fit(x, y); return { f, s: busy(f[0], f[1], w, h) + hits(...f) * 5 + ((a === 0) === early ? 0 : 9) + c * (early ? 6 : -3) }; })).sort((m, n) => m.s - n.s)[0]!.f;
    }
    const [x, y] = at; placed.push({ x, y, w, h });
    d.style.left = `${x}px`; d.style.top = `${y}px`;
    const attr = { fill: '#fff', stroke: '#000', 'stroke-width': q.kind === 'shout' ? 4 : 3, 'stroke-linejoin': 'round' };
    if (caption) el('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, ...attr, 'stroke-width': 2.4 });
    else {
      const rx = w / 2, ry = h / 2, mouth = PAGE.avoid && q.own ? faces.filter((f) => f.panel === i).sort((m, n) => n.w * n.h - m.w * m.h)[0] : null, tail = PAGE.avoid ? (mouth ? [mouth.x + mouth.w / 2, mouth.y + mouth.h * 0.8] as P : null) : q.tail ? [b.x + q.tail[0] * b.w, b.y + q.tail[1] * b.h] as P : null, N = 72, out: P[] = [];
      const ta = tail ? Math.atan2((tail[1] - y) / ry, (tail[0] - x) / rx) : null;
      for (let n = 0; n < N; n++) {
        const a = (n / N) * 2 * Math.PI, sup = 2.35, ca = Math.cos(a), sa = Math.sin(a);
        let m = (Math.abs(ca) ** sup + Math.abs(sa) ** sup) ** (-1 / sup);
        if (q.kind === 'shout') m *= n % 4 === 0 ? 1.2 + rnd() * 0.12 : n % 4 === 2 ? 0.99 : 1.06;
        if (ta !== null && q.kind !== 'think') {
          const da = Math.atan2(Math.sin(a - ta), Math.cos(a - ta));
          if (Math.abs(da) < Math.PI / N + 1e-6 && out.length >= 0 && !out.some((o) => (o as any).tail)) {
            // the tail runs part of the way to the speaker's mouth, never across the face
            const x1 = x + ca * rx * m, y1 = y + sa * ry * m;
            let len = Math.min(1, 62 / Math.hypot(tail![0] - x1, tail![1] - y1));
            // A tail stops before it reaches a face.
            if (settled) while (len > 0.02 && faces.some((f) => { const tx = x1 + (tail![0] - x1) * len, ty = y1 + (tail![1] - y1) * len; return tx > f.x - 4 && tx < f.x + f.w + 4 && ty > f.y - 4 && ty < f.y + f.h + 4; })) len *= 0.85;
            const t: any = [x + ca * rx * m + (tail![0] - (x + ca * rx * m)) * len, y + sa * ry * m + (tail![1] - (y + sa * ry * m)) * len]; t.tail = true; out.push(t); continue;
          }
        }
        out.push([x + ca * rx * m, y + sa * ry * m]);
      }
      el('polygon', { points: pts(out), ...attr, ...(q.kind === 'whisper' ? { 'stroke-dasharray': '9 7' } : {}) });
      if (q.kind === 'think' && tail) for (const [t, r] of [[0.12, 11], [0.36, 7], [0.56, 4.5]] as const) {
        const ex = x + Math.cos(ta!) * rx, ey = y + Math.sin(ta!) * ry; el('circle', { cx: ex + (tail[0] - ex) * t, cy: ey + (tail[1] - ey) * t, r, ...attr });
      }
    }
    report.balloons.push({ panel: i, kind: q.kind, text: q.text, size, x: x - w / 2, y: y - h / 2, w, h, tw, th, ...(settled ? { lines: lines.split('\n').length, inPanel: within(poly, { x: x - w / 2, y: y - h / 2, w, h }) } : {}) });
  }
  if (PAGE.title) {
    const t = div(PAGE.title.series, {}, 'title');
    if (across) {
      // The title goes where it hides no face: at the top if it can, else smaller or further down.
      let best: any = null; const list = PAGE.title.series.split(' ');
      for (let z = 96; z >= 60; z -= 6) for (let n = 1; n <= 4; n++) {
        ctx.font = `400 ${z}px Loud`; const l = breaks(list, n, (q) => ctx.measureText(q).width); if (!l) continue;
        const w = Math.max(...l.map((q) => ctx.measureText(q).width)) + 20, h = l.length * z * 1.08; if (w > W - 90) continue;
        for (let y = 50; y + h < 1230; y += 20) for (const x of [(W - w) / 2, 45, W - 45 - w]) {
          let cost = (y - 50) * 2 + (96 - z) * 24 + (x === (W - w) / 2 ? 0 : 160);
          for (const f of faces) cost += over({ x, y, w, h }, { x: f.x - f.w * 0.2, y: f.y - f.h * 0.6, w: f.w * 1.4, h: f.h * 1.8 }) * 3;
          if (!best || cost < best.cost) best = { cost, x, y, w, h, z, l };
        }
      }
      t.replaceChildren(...best.l.flatMap((q: string, k: number) => (k ? [document.createElement('br'), q] : [q])));
      Object.assign(t.style, { left: `${best.x}px`, right: 'auto', width: `${best.w}px`, top: `${best.y}px`, padding: '0', fontSize: `${best.z}px`, whiteSpace: 'nowrap', textAlign: best.x === 45 ? 'left' : best.x > (W - best.w) / 2 + 1 ? 'right' : 'center' });
      report.balloons.push({ panel: 0, kind: 'sfx', title: true, text: best.l.join(' '), size: best.z, x: best.x, y: best.y, w: best.w, h: best.h, inPanel: 1 });
    }
    div(`${PAGE.title.number}${across ? ':' : ''} ${PAGE.title.chapter}`, {}, 'chapter');
    if (PAGE.title.note) div(`${PAGE.title.note} \u2190`, {}, 'note');
  }
  if (PAGE.end) div(PAGE.letters.end, {}, 'end');
  // How much of each face the text hides, measured inside the balloon's rounded outline.
  if (PAGE.faces) report.faces = faces.map((f) => {
    let hit = 0; const by = new Set<string>();
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      const px = f.x + ((i + 0.5) / 16) * f.w, py = f.y + ((j + 0.5) / 16) * f.h;
      const o = report.balloons.find((q: any) => (q.kind === 'sfx' || q.kind === 'caption' ? px > q.x && px < q.x + q.w && py > q.y && py < q.y + q.h : Math.abs((px - q.x - q.w / 2) / (q.w / 2)) ** 2.35 + Math.abs((py - q.y - q.h / 2) / (q.h / 2)) ** 2.35 < 1));
      if (o) { hit++; by.add(o.text.slice(0, 12)); }
    }
    return { ...f, covered: +(hit / 256).toFixed(3), by: [...by] };
  });
  const out = document.createElement('script'); out.type = 'application/json'; out.id = 'report'; out.textContent = JSON.stringify(report); document.body.appendChild(out);
})().catch((e) => { const out = document.createElement('script'); out.type = 'application/json'; out.id = 'report'; out.textContent = JSON.stringify({ error: String(e) }); document.body.appendChild(out); });
