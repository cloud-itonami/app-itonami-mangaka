/** Runs in the browser: draws one finished page from window.PAGE and writes a layout report into #report. */
type P = [number, number];
interface In {
  polys: P[][]; images: string[]; panels: any[]; title: null | { series: string; chapter: string; number: string };
  end: boolean; scale: number; seed: number;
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
  const report: any = { panels: [], balloons: [], fonts: [...document.fonts].filter((f) => f.status === 'loaded').length };

  // 1. Pictures, clipped to their panels and printed with a dot screen.
  for (const [i, poly] of PAGE.polys.entries()) {
    const p = PAGE.panels[i], b = box(poly), img = new Image();
    img.src = PAGE.images[i]!; await img.decode();
    const zoom = p.zoom ?? 1.02, k = Math.max(b.w / img.width, b.h / img.height) * zoom, [fx, fy] = p.focus ?? [0.5, 0.45];
    const dw = img.width * k, dh = img.height * k;
    const dx = b.x - Math.min(Math.max(fx * dw - b.w / 2, 0), dw - b.w), dy = b.y - Math.min(Math.max(fy * dh - b.h / 2, 0), dh - b.h);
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
      for (const part of line.split(/(!\?|!!)/)) {
        if (part === '!?' || part === '!!') { const c = document.createElement('span'); c.className = 'tcy'; c.textContent = part; d.appendChild(c); } else d.append(part.replace(/!/g, '\uFF01').replace(/\?/g, '\uFF1F'));
      }
    }
    text.appendChild(d); return d;
  };
  // 4. Sound effects, under the balloons.
  for (const [i, poly] of PAGE.polys.entries()) for (const f of PAGE.panels[i].sfx ?? []) {
    const b = box(poly), d = div(f.text, { left: `${b.x + f.at[0] * b.w}px`, top: `${b.y + f.at[1] * b.h}px`, fontSize: `${f.size}px`, transform: `translate(-50%,-50%) rotate(${f.rotate ?? 0}deg) skewX(-6deg)` }, `sfx${f.vertical ? ' v' : ''}${f.invert ? ' inv' : ''}`);
    const r = d.getBoundingClientRect(); report.balloons.push({ panel: i, kind: 'sfx', text: f.text, x: r.x / S, y: r.y / S, w: r.width / S, h: r.height / S });
  }
  // 5. Balloons and captions, set as type.
  for (const [i, poly] of PAGE.polys.entries()) for (const [bi, q] of (PAGE.panels[i].balloons ?? []).entries()) {
    const b = box(poly), size = q.size ?? (q.kind === 'shout' ? 37 : q.kind === 'caption' ? 28 : 31);
    const d = div(q.text, { fontSize: `${size}px` }, `b ${q.kind}`), tw = d.offsetWidth, th = d.offsetHeight;
    const caption = q.kind === 'caption', w = caption ? tw + 26 : tw * 1.28 + 34, h = caption ? th + 28 : th * 1.22 + 40;
    const fit = (x: number, y: number): P => [Math.min(Math.max(x, w / 2 + 14), W - w / 2 - 14), Math.min(Math.max(y, h / 2 + 14), H - h / 2 - 14)];
    const hits = (x: number, y: number) => placed.reduce((m, o) => m + Math.max(0, Math.min(x + w / 2, o.x + o.w / 2) - Math.max(x - w / 2, o.x - o.w / 2)) * Math.max(0, Math.min(y + h / 2, o.y + o.h / 2) - Math.max(y - h / 2, o.y - o.h / 2)), 0);
    let at: P;
    if (q.at) at = fit(b.x + q.at[0] * b.w, b.y + q.at[1] * b.h);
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
      const rx = w / 2, ry = h / 2, tail = q.tail ? [b.x + q.tail[0] * b.w, b.y + q.tail[1] * b.h] as P : null, N = 72, out: P[] = [];
      const ta = tail ? Math.atan2((tail[1] - y) / ry, (tail[0] - x) / rx) : null;
      for (let n = 0; n < N; n++) {
        const a = (n / N) * 2 * Math.PI, sup = 2.35, ca = Math.cos(a), sa = Math.sin(a);
        let m = (Math.abs(ca) ** sup + Math.abs(sa) ** sup) ** (-1 / sup);
        if (q.kind === 'shout') m *= n % 4 === 0 ? 1.2 + rnd() * 0.12 : n % 4 === 2 ? 0.99 : 1.06;
        if (ta !== null && q.kind !== 'think') {
          const da = Math.atan2(Math.sin(a - ta), Math.cos(a - ta));
          if (Math.abs(da) < Math.PI / N + 1e-6 && out.length >= 0 && !out.some((o) => (o as any).tail)) {
            // the tail runs part of the way to the speaker's mouth, never across the face
            const len = Math.min(1, 62 / Math.hypot(tail![0] - (x + ca * rx * m), tail![1] - (y + sa * ry * m)));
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
    report.balloons.push({ panel: i, kind: q.kind, text: q.text, size, x: x - w / 2, y: y - h / 2, w, h, tw, th });
  }
  if (PAGE.title) {
    div(PAGE.title.series, {}, 'title'); div(`${PAGE.title.number} ${PAGE.title.chapter}`, {}, 'chapter');
  }
  if (PAGE.end) div('つづく', {}, 'end');
  const out = document.createElement('script'); out.type = 'application/json'; out.id = 'report'; out.textContent = JSON.stringify(report); document.body.appendChild(out);
})().catch((e) => { const out = document.createElement('script'); out.type = 'application/json'; out.id = 'report'; out.textContent = JSON.stringify({ error: String(e) }); document.body.appendChild(out); });
