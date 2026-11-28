// Tiny pixel-art raster toolkit
import { PNG } from 'pngjs';
import { writeFileSync } from 'fs';
import gifenc from 'gifenc';
const { GIFEncoder, quantize, applyPalette } = gifenc;

export const hex = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255]; };
export class Cv {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return; const C = typeof c === 'string' ? hex(c) : c; const i = (y * this.w + x) * 4; this.d[i] = C[0]; this.d[i + 1] = C[1]; this.d[i + 2] = C[2]; this.d[i + 3] = C[3] ?? 255; }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; const i = (y * this.w + x) * 4; return this.d[i + 3] ? [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // even-odd scanline polygon fill; pts=[[x,y],...]; c can be a function(x,y)
  poly(pts, c) {
    const ys = pts.map(p => p[1]); const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const sy = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + (sy - ay) / (by - ay) * (bx - ax)); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
    }
  }
  line(x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (;;) { this.set(x0, y0, typeof c === 'function' ? c(x0, y0) : c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } }
  // iso line with clean 2:1 steps
  isoLine(x, y, n, dir, c) { for (let k = 0; k < n; k++) { this.set(x + dir * 2 * k, y + k, c); this.set(x + dir * (2 * k + 1), y + k, c); } }
  disc(cx, cy, r, c) { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
  ellipse(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, typeof c === 'function' ? c(x, y) : c); }
  // outline all opaque pixels that touch transparency with color c (selective outer outline)
  outline(c) { const add = []; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.get(x, y)) { if (this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y + 1) || this.get(x, y - 1)) add.push([x, y]); } add.forEach(([x, y]) => this.set(x, y, c)); }
  blit(src, ox, oy) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const p = src.get(x, y); if (p) this.set(ox + x, oy + y, p); } }
}
export const dith = (x, y) => (x + y) % 2 === 0; // checkerboard
export const bayer = (x, y) => [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y & 3][x & 3] / 16;
export function savePng(cv, path, scale = 1) {
  const png = new PNG({ width: cv.w * scale, height: cv.h * scale });
  for (let y = 0; y < cv.h * scale; y++) for (let x = 0; x < cv.w * scale; x++) { const si = (Math.floor(y / scale) * cv.w + Math.floor(x / scale)) * 4, di = (y * cv.w * scale + x) * 4; for (let k = 0; k < 4; k++) png.data[di + k] = cv.d[si + k]; }
  writeFileSync(path, PNG.sync.write(png));
}
export function saveGif(frames, path, delay = 160) {
  const w = frames[0].w, h = frames[0].h;
  const all = new Uint8ClampedArray(w * h * 4 * frames.length); frames.forEach((f, i) => all.set(f.d, i * w * h * 4));
  const map = new Map(), palette = [[0, 0, 0, 0]];
  for (let i = 0; i < all.length; i += 4) { if (all[i + 3] < 128) continue; const k = (all[i] << 16) | (all[i + 1] << 8) | all[i + 2]; if (!map.has(k)) { map.set(k, palette.length); palette.push([all[i], all[i + 1], all[i + 2], 255]); } }
  if (palette.length > 256) throw new Error(path + ' has ' + palette.length + ' colors');
  while (palette.length < 2) palette.push([0, 0, 0, 255]);
  const ti = 0;
  const gif = GIFEncoder();
  frames.forEach(f => { const idx = new Uint8Array(w * h); for (let p = 0; p < w * h; p++) { const i = p * 4; idx[p] = f.d[i + 3] < 128 ? 0 : map.get((f.d[i] << 16) | (f.d[i + 1] << 8) | f.d[i + 2]); }
    gif.writeFrame(idx, w, h, { palette, delay, transparent: ti >= 0, transparentIndex: ti >= 0 ? ti : 0, dispose: 2 }); });
  gif.finish(); writeFileSync(path, gif.bytes());
}
