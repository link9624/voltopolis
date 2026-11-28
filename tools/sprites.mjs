import { Cv as Base, hex, dith, bayer, savePng, saveGif } from './pix.mjs';
import { mkdirSync } from 'fs';
mkdirSync('out', { recursive: true }); mkdirSync('../docs/sprites/still', { recursive: true });
const TY = 6;
class Cv extends Base { set(x, y, c) { super.set(x, y + TY, c); } get(x, y) { return super.get(x, y + TY); } }

const W = 40, H = 62, OUT = '#1a1420';
// ramps dark -> light
const R = {
  conc: ['#34323f', '#575866', '#82848f', '#aeb0b6', '#d9dad5'],
  white: ['#454a5a', '#767b8c', '#a9adb8', '#d3d6db', '#f4f4ef'],
  brick: ['#3a1c1c', '#6e2f26', '#9c4632', '#c4663f', '#e08b5a'],
  roof: ['#1f2a3d', '#33465f', '#4f6a87', '#7393b0', '#a7c2d6'],
  orange: ['#6b2e0e', '#b3541a', '#e88a2a', '#ffb84d', '#ffe08a'],
  purple: ['#2e1f5c', '#4f3a9a', '#7c62d6', '#a990f0', '#d8c9ff'],
  green: ['#1e3b1c', '#2f5d2a', '#4c8a3c', '#78b356', '#a9d67a'],
  grass: ['#23401f', '#335c2a', '#4b7f35', '#6aa144', '#93c45a'],
  water: ['#0f2a4a', '#1a4573', '#2a679e', '#3f8fc6', '#7cc0e6'],
  dirt: ['#3e2f22', '#5d4632', '#7f6246', '#a2825d', '#c4a77c'],
  panel: ['#0c1630', '#18295a', '#26448f', '#3f6fc8', '#9cc4ff'],
  wood: ['#3d2414', '#6a3f1f', '#96602e', '#bf8644', '#e0b070'],
  steel: ['#2a2a30', '#4a4a52', '#74747c', '#a0a0a6', '#cfcfd2'],
  smoke: ['#3d3b42', '#5c5a62', '#7e7c84', '#a3a1a8', '#c8c6cc'],
  steam: ['#8a90a0', '#aeb4c2', '#cfd4de', '#e8ecf2', '#ffffff'],
  red: ['#4a1010', '#8a1c1c', '#c8302a', '#ff5a4a', '#ffa090'],
  beige: ['#4a3a28', '#7d6648', '#b09468', '#d8c094', '#f2e2bc'],
  teal: ['#0b3b3a', '#136b66', '#22a59b', '#4fd1c4', '#a6f0e6'],
  yellow: ['#5a4300', '#a07a00', '#e0b000', '#ffd23f', '#fff0a0'],
  pink: ['#4a1d33', '#7d3557', '#b45a83', '#d98aaa', '#f6c0d4'],
  maroon: ['#3a0f18', '#5f1a28', '#8c2f39', '#b8505a', '#e08a8f'],
  lava: ['#3a140c', '#6e2414', '#a83a1e', '#e2563b', '#ff9a6a'],
  cyan: ['#0c3440', '#12606f', '#1f98a8', '#4fd0e0', '#b0f4ff'],
};
// iso projection: u -> right-down, v -> left-down, z up. origin = pad apex
const OX = 20, OY = 34;
const P = (u, v, z = 0) => [OX + (u - v) * 2, OY + (u + v) - z];

function pad(cv, ramp, frame = 0, kind) {
  // diamond u,v in [0,9.5]: apex(20,34) left(1,43.5) right(39,43.5) bottom(20,53)
  const pts = [P(0, 0), P(9.5, 0), P(9.5, 9.5), P(0, 9.5)];
  cv.poly(pts, (x, y) => { const n = bayer(x, y); const t = (x * 7 + y * 13) % 17;
    return t === 0 ? ramp[3] : t === 5 ? ramp[1] : (n < 0.15 ? ramp[3] : ramp[2]); });
  // lip
  for (let x = 1; x <= 38; x++) { const yb = x <= 20 ? 43 + Math.floor((x - 1) / 2) + 1 : 53 - Math.floor((x - 20) / 2); cv.set(x, yb, ramp[1]); cv.set(x, yb + 1, ramp[0]); }
  // highlight back edges
  cv.isoLine(20, 34, 10, 1, ramp[4]); cv.isoLine(19, 34, 10, -1, ramp[3]);
}
function waterPad(cv, frame) {
  const r = R.water; const pts = [P(0, 0), P(9.5, 0), P(9.5, 9.5), P(0, 9.5)];
  cv.poly(pts, (x, y) => { const w = (x + 2 * y + frame * 3) % 12; return w === 0 ? r[4] : w === 1 ? r[3] : bayer(x, y) < 0.3 ? r[1] : r[2]; });
  for (let x = 1; x <= 38; x++) { const yb = x <= 20 ? 44 + Math.floor((x - 1) / 2) : 53 - Math.floor((x - 20) / 2); cv.set(x, yb, r[1]); cv.set(x, yb + 1, r[0]); }
  cv.isoLine(20, 34, 10, 1, r[3]); cv.isoLine(19, 34, 10, -1, r[3]);
}
function box(cv, u0, v0, du, dv, z0, h, top, left, right, opt = {}) {
  const u1 = u0 + du, v1 = v0 + dv;
  cv.poly([P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z0 + h), P(u0, v1, z0 + h)], opt.leftFn || left[2]);
  cv.poly([P(u1, v1, z0), P(u1, v0, z0), P(u1, v0, z0 + h), P(u1, v1, z0 + h)], opt.rightFn || right[1]);
  cv.poly([P(u0, v0, z0 + h), P(u1, v0, z0 + h), P(u1, v1, z0 + h), P(u0, v1, z0 + h)], opt.topFn || top[3]);
  // edge lights
  const [fx, fy] = P(u1, v1, z0 + h); const [lx, ly] = P(u0, v1, z0 + h); const [rx, ry] = P(u1, v0, z0 + h);
  cv.line(lx, ly, fx, fy, top[4]); cv.line(fx, fy, rx, ry, top[2]);
  const [bx, by] = P(u1, v1, z0); cv.line(fx, fy + 1, bx, by - 1, left[3]);
  return { u1, v1 };
}
function windowsL(cv, u0, u1, v, z, c, step = 2) { for (let u = u0; u < u1; u += step) { const [x, y] = P(u, v, z); cv.set(x, y, c); cv.set(x + 1, y, c); cv.set(x, y - 1, c); cv.set(x + 1, y - 1, c); } }
function windowsR(cv, v0, v1, u, z, c, step = 2) { for (let v = v0; v < v1; v += step) { const [x, y] = P(u, v, z); cv.set(x - 1, y, c); cv.set(x - 2, y, c); cv.set(x - 1, y - 1, c); cv.set(x - 2, y - 1, c); } }
function cyl(cv, cx, by, r, h, ramp, topC, rfn) {
  const ry = r / 2;
  for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    for (let y = Math.floor(by - h - ry); y <= Math.ceil(by + ry); y++) {
      const z = by - y; const rr = rfn ? rfn(Math.max(0, Math.min(h, z)) / h) : r; const dx = x + 0.5 - cx; if (Math.abs(dx) > rr) continue;
      const e = Math.sqrt(Math.max(0, 1 - (dx / rr) ** 2)) * rr / 2;
      if (y + 0.5 > by + e || y + 0.5 < by - h - e) continue;
      const n = dx / rr; const b = bayer(x, y);
      let k = n < -0.78 ? 2 : n < -0.2 ? 4 : n < 0.3 ? 3 : n < 0.72 ? 2 : 1;
      if (Math.abs(n + 0.2) < 0.12 && b < 0.5) k = 3; if (Math.abs(n - 0.3) < 0.1 && b < 0.5) k = 2;
      cv.set(x, y, ramp[k]);
    }
  }
  const rt = rfn ? rfn(1) : r;
  cv.ellipse(cx, by - h, rt, rt / 2, topC || ramp[3]);
}
function puff(cv, cx, cy, r, ramp) {
  cv.disc(cx, cy, r, (x, y) => { const d = (x + 0.5 - cx) + (y + 0.5 - cy); const b = bayer(x, y);
    return d < -r * 0.6 ? ramp[4] : d < -r * 0.1 ? (b < 0.5 ? ramp[4] : ramp[3]) : d < r * 0.5 ? ramp[3] : (b < 0.5 ? ramp[2] : ramp[3]); });
}
function finish(cv) { const b = new Base(cv.w, cv.h); b.d = cv.d; b.outline(OUT); return b; }
function shadow(cv, pts) { cv.poly(pts, (x, y) => (dith(x, y) ? '#00000000' : null)); }

const S = {};
// ---------- NUCLEAR ----------
S.nuclear = f => { const cv = new Cv(W, H); pad(cv, R.conc);
  // reactor dome + aux
  box(cv, 5.5, 1, 3.5, 3, 0, 4, R.conc, R.conc, R.conc, { leftFn: R.conc[3], rightFn: R.conc[1], topFn: R.conc[2] });
  cyl(cv, 25, 44, 5.5, 6, R.white, R.white[3]);
  cv.disc(25, 38, 5.5, (x, y) => { const d = (x - 23) ** 2 + (y - 35.5) ** 2; return y > 38 ? null : d < 5 ? R.white[4] : (x < 26 ? R.white[3] : R.white[2]); });
  cv.ellipse(25, 38, 5.5, 2.2, (x, y) => (y >= 38 ? R.white[2] : null));
  cv.rect(23, 41, 2, 2, R.purple[2]);
  // cooling tower (hyperboloid)
  const prof = t => 7.5 - 3.2 * Math.sin(Math.PI * Math.min(1, t * 1.05) * 0.78);
  cyl(cv, 12, 45, 7.5, 25, R.white, R.white[0], prof);
  const rt = prof(1); cv.ellipse(12, 20, rt, rt / 2, R.conc[0]); cv.ellipse(12, 20.6, rt - 1, (rt - 1) / 2, R.conc[1]);
  for (let x = 12 - rt; x <= 12 + rt; x++) cv.set(x, 20 - Math.round(Math.sqrt(Math.max(0, 1 - ((x - 12) / rt) ** 2)) * rt / 2), R.white[4]);
  // purple band
  for (let x = 6; x <= 18; x++) { const t = (45 - 33) / 25; const r = prof(t); if (Math.abs(x + 0.5 - 12) <= r) { const e = Math.round(Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 12) / r) ** 2)) * r / 2); cv.set(x, 33 + e, R.purple[x < 13 ? 3 : 2]); cv.set(x, 34 + e, R.purple[x < 13 ? 2 : 1]); } }
  // steam (animated)
  const ph = [0, 1, 2, 3].map(k => (f + k) % 4);
  [[11, 16, 4], [15, 11, 4.5], [10, 7, 3.5], [16, 4, 3]].forEach(([x, y, r], k) => { const p = ph[k]; puff(cv, x + (p % 2), y - p * 1.2 + 2, r + (p === 1 ? 0.5 : 0) - (k === 3 && p === 3 ? 1 : 0), R.steam); });
  return finish(cv); };
// ---------- GAS ----------
S.gas = f => { const cv = new Cv(W, H); pad(cv, R.conc);
  // stacks behind
  cyl(cv, 25, 36, 2.2, 22, R.white, R.conc[0]); cyl(cv, 31, 39, 2.2, 19, R.white, R.conc[0]);
  [[25, 17], [31, 23]].forEach(([x, y]) => { cv.rect(x - 2, y + 1, 5, 2, R.orange[3]); cv.rect(x - 2, y + 3, 5, 1, R.orange[1]); });
  if (f < 2) { cv.set(25, 13, R.red[4]); cv.set(31, 19, R.red[4]); } else { cv.set(25, 13, R.red[1]); cv.set(31, 19, R.red[1]); }
  // heat shimmer
  [[25, 10], [31, 16]].forEach(([x, y]) => { const o = f % 2 ? 1 : -1; cv.set(x + o, y, R.steam[3]); cv.set(x - o, y - 2, R.steam[2]); cv.set(x + o, y - 4, R.steam[2]); });
  // HRSG block
  box(cv, 5, 0.5, 3, 3, 0, 9, R.conc, R.conc, R.conc, { leftFn: R.conc[3], rightFn: R.conc[1], topFn: R.conc[2] });
  // turbine hall
  box(cv, 1, 4.5, 7, 4.5, 0, 8, R.roof, R.beige, R.beige, { leftFn: (x, y) => y % 3 === 0 ? R.beige[3] : R.beige[4], rightFn: (x, y) => y % 3 === 0 ? R.beige[1] : R.beige[2], topFn: (x, y) => (x + y) % 4 === 0 ? R.roof[2] : R.roof[3] });
  windowsL(cv, 1.5, 8, 9, 4, R.roof[1], 2);
  // orange stripe
  for (let u = 1; u < 8; u += 0.5) { const [x, y] = P(u, 9, 7); cv.set(x, y, R.orange[3]); cv.set(x + 1, y, R.orange[3]); }
  for (let v = 4.5; v < 9; v += 0.5) { const [x, y] = P(8, v, 7); cv.set(x - 1, y, R.orange[1]); cv.set(x - 2, y, R.orange[1]); }
  return finish(cv); };
// ---------- COAL ----------
S.coal = f => { const cv = new Cv(W, H); pad(cv, R.dirt);
  // coal pile
  cv.ellipse(9, 46, 6, 3.4, (x, y) => (bayer(x, y) < 0.12 ? '#6a6a78' : y < 45 ? '#2c2a30' : '#1f1d22'));
  cv.ellipse(9, 44.5, 3.5, 2.2, (x, y) => (bayer(x, y) < 0.2 ? '#7c7c8a' : '#2c2a30'));
  // chimney
  cyl(cv, 28, 39, 2.6, 31, R.white, R.conc[0]);
  [14, 22, 30].forEach(y => { for (let x = 25; x <= 31; x++) { const p = cv.get(x, y); if (p) { cv.set(x, y, x < 28 ? R.red[3] : R.red[2]); cv.set(x, y + 1, x < 28 ? R.red[2] : R.red[1]); } } });
  // boiler house
  box(cv, 2, 4.5, 6.5, 4.5, 0, 10, R.conc, R.brick, R.brick, { leftFn: (x, y) => (y % 3 === 0 || (x + Math.floor(y / 3) * 2) % 4 === 0) ? R.brick[2] : R.brick[3], rightFn: (x, y) => (y % 3 === 0 || (x + Math.floor(y / 3) * 2) % 4 === 0) ? R.brick[0] : R.brick[1], topFn: (x, y) => (x + y) % 5 === 0 ? R.conc[1] : R.conc[2] });
  windowsL(cv, 2.5, 8.5, 9, 6, R.yellow[3], 2);
  // smoke
  [[29, 6, 3.2], [33, 3, 3.6], [37, 1, 3], [24, 3, 2.4]].forEach(([x, y, r], k) => { const p = (f + k) % 4; puff(cv, x + p * 0.7 - 1, y - p * 0.6 + 1, r + (p % 2) * 0.4, R.smoke); });
  return finish(cv); };
// ---------- HYDRO ----------
S.hydro = f => { const cv = new Cv(W, H); pad(cv, R.grass);
  // reservoir behind the dam (v < 3.4)
  cv.poly([P(0, 0), P(9.5, 0), P(9.5, 3.4), P(0, 3.4)], (x, y) => { const w = (x + 2 * y + f * 2) % 10; return w === 0 ? R.water[4] : w === 5 ? R.water[3] : bayer(x, y) < 0.35 ? R.water[1] : R.water[2]; });
  // river below the dam, flowing toward the front
  cv.poly([P(3.6, 4.6), P(6.2, 4.6), P(6.6, 9.5), P(3.2, 9.5)], (x, y) => { const w = (y * 2 - x + 200 - f * 3) % 7; return w === 0 ? R.water[4] : w < 3 ? R.water[3] : R.water[2]; });
  // dam wall along u
  box(cv, 0, 3.4, 9.5, 1.2, 0, 8, R.conc, R.conc, R.conc, { leftFn: (x, y) => (x % 4 === 0 ? R.conc[2] : R.conc[3]), rightFn: R.conc[1], topFn: (x, y) => (x % 3 === 0 ? R.conc[3] : R.conc[4]) });
  // spillway torrent down the front face
  for (let u = 3.8; u <= 5.8; u += 0.5) { const [x, y] = P(u, 4.6, 8);
    for (let d = 0; d < 9; d++) { const c = (d + f * 2 + Math.round(u * 2)) % 4 === 0 ? R.water[3] : R.steam[4 - ((d + f) % 2)]; cv.set(x, y + d, c); cv.set(x + 1, y + d, c); } }
  [[19, 50], [23, 51], [27, 52]].forEach(([x, y], k) => puff(cv, x + ((f + k) % 2), y - ((f + k) % 3 === 0 ? 1 : 0), 1.8, R.steam));
  // powerhouse + transformer
  box(cv, 7, 5.6, 2.2, 2.2, 0, 4, R.roof, R.conc, R.conc, { leftFn: (x, y) => (y % 2 ? R.conc[3] : R.conc[4]), rightFn: R.conc[1], topFn: R.roof[3] });
  box(cv, 1, 6, 1.6, 1.6, 0, 3, R.steel, R.steel, R.steel, { leftFn: R.steel[3], rightFn: R.steel[1], topFn: R.steel[4] });
  return finish(cv); };
// ---------- WIND ----------
S.wind = f => { const cv = new Cv(W, H); waterPad(cv, f);
  // transition piece & tower
  cv.rect(18, 40, 4, 4, R.yellow[3]); cv.rect(20, 40, 2, 4, R.yellow[2]); cv.rect(18, 44, 4, 1, R.yellow[1]);
  for (let y = 12; y < 40; y++) { const t = (40 - y) / 28; const hw = 2 - t * 0.9; for (let x = Math.round(20 - hw); x < Math.round(20 + hw); x++) cv.set(x, y, x < 19 ? R.white[3] : x < 20 ? R.white[4] : R.white[2]); }
  // nacelle
  cv.rect(17, 9, 7, 4, R.white[3]); cv.rect(17, 12, 7, 1, R.white[1]); cv.rect(21, 9, 3, 3, R.white[2]); cv.rect(17, 9, 7, 1, R.white[4]);
  // blades
  const hx = 16.5, hy = 10.5;
  for (let b = 0; b < 3; b++) { const a = (f * 30 + b * 120 - 90) * Math.PI / 180;
    for (let s = 1.5; s <= 15; s += 0.4) { const x = hx + Math.cos(a) * s, y = hy + Math.sin(a) * s; cv.set(x, y, s < 12 ? R.white[4] : R.red[3]); if (s < 9) cv.set(x + Math.cos(a + 1.57), y + Math.sin(a + 1.57), R.white[2]); } }
  cv.disc(hx, hy, 1.6, R.teal[3]); cv.set(hx - 1, hy - 1, R.teal[4]);
  return finish(cv); };
// ---------- SOLAR ----------
S.solar = f => { const cv = new Cv(W, H); pad(cv, R.grass);
  const panel = (u, v, idx) => { const z = 3; const pts = [P(u, v, z + 3), P(u + 4, v, z + 3), P(u + 4, v + 2.2, z), P(u, v + 2.2, z)];
    const glintRow = (f + idx) % 4;
    cv.poly(pts, (x, y) => { const local = (x - 2 * y + 400) % 6; const g = (x + y + 400) % 8 === glintRow * 2;
      return g ? R.panel[4] : local === 0 ? R.panel[3] : (y % 2 ? R.panel[2] : R.panel[1]); });
    const [a, b] = P(u, v, z + 3), [c, d] = P(u + 4, v, z + 3); cv.line(a, b, c, d, R.steel[4]);
    const [e, g] = P(u + 2, v + 2.2, 0); cv.line(e, g, e, g - 3, R.steel[1]); };
  panel(0.8, 0.6, 0); panel(5, 0.6, 1); panel(0.8, 3.8, 2); panel(5, 3.8, 3); panel(0.8, 7, 1); panel(5, 7, 2);
  box(cv, 8, 6.2, 1.2, 1.2, 0, 3, R.yellow, R.conc, R.conc, { leftFn: R.conc[3], rightFn: R.conc[1], topFn: R.yellow[3] });
  return finish(cv); };
// ---------- BIOMASS ----------
S.biomass = f => { const cv = new Cv(W, H); pad(cv, R.dirt);
  cyl(cv, 27, 38, 1.8, 17, R.white, R.conc[0]);
  [[27, 17, 2.4], [29, 13, 2.8], [26, 9, 2.2]].forEach(([x, y, r], k) => { const p = (f + k) % 4; puff(cv, x + (p % 2), y - p + 1, r, R.steam); });
  box(cv, 1, 3.5, 6, 5, 0, 8, R.roof, R.beige, R.beige, { leftFn: (x, y) => x % 3 === 0 ? R.beige[3] : R.beige[4], rightFn: (x, y) => x % 3 === 0 ? R.beige[1] : R.beige[2], topFn: (x, y) => (x - 2 * y + 400) % 4 === 0 ? R.steel[2] : R.steel[3] });
  for (let u = 1; u < 7; u += 0.5) { const [x, y] = P(u, 8.5, 7); cv.set(x, y, R.green[3]); cv.set(x + 1, y, R.green[3]); cv.set(x, y + 1, R.green[2]); cv.set(x + 1, y + 1, R.green[2]); }
  windowsL(cv, 1.5, 7, 8.5, 4, R.yellow[3], 2.5);
  // log pile
  const logs = [[27, 49], [31, 49], [35, 47], [29, 46], [33, 46], [31, 43]];
  logs.forEach(([x, y]) => { cv.disc(x, y, 2.1, R.wood[2]); cv.disc(x - 0.3, y - 0.3, 1.3, R.wood[4]); cv.set(x - 0.5, y - 0.5, R.wood[3]); });
  // conveyor dots
  for (let k = 0; k < 3; k++) { const t = ((f + k * 1.33) % 4) / 4; cv.set(22 + t * 5, 44 - t * 3, R.wood[1]); }
  return finish(cv); };
// ---------- WASTE ----------
S.waste = f => { const cv = new Cv(W, H); pad(cv, R.conc);
  cyl(cv, 29, 38, 2.2, 22, R.white, R.conc[0]);
  [[29, 12, 2.6], [32, 8, 3], [28, 5, 2.4]].forEach(([x, y, r], k) => { const p = (f + k) % 4; puff(cv, x + (p % 2), y - p + 1, r, R.steam); });
  box(cv, 1, 3.5, 7, 5, 0, 10, R.steel, R.conc, R.conc, { leftFn: (x, y) => y % 4 === 0 ? R.conc[2] : R.conc[3], rightFn: (x, y) => y % 4 === 0 ? R.conc[0] : R.conc[1], topFn: (x, y) => (x + y) % 4 === 0 ? R.steel[2] : R.steel[3] });
  for (let u = 1; u < 8; u += 0.5) { const [x, y] = P(u, 8.5, 8); cv.set(x, y, R.pink[3]); cv.set(x + 1, y, R.pink[3]); cv.set(x, y + 1, R.pink[2]); cv.set(x + 1, y + 1, R.pink[2]); }
  // garbage truck
  const tu = 8.6 - (f % 4) * 0.25; box(cv, tu - 2.4, 8.1, 2.4, 1.4, 0.5, 3, R.green, R.green, R.green, { leftFn: R.green[3], rightFn: R.green[1], topFn: R.green[4] });
  box(cv, tu, 8.1, 0.9, 1.4, 0.5, 2, R.white, R.white, R.white, { leftFn: R.white[3], rightFn: R.white[1], topFn: R.white[4] });
  return finish(cv); };
// ---------- IMPORT (tie line pylon) ----------
S.import = f => { const cv = new Cv(W, H); pad(cv, R.dirt);
  const st = R.steel;
  const legL = [[13, 48], [18, 8]], legR = [[27, 48], [22, 8]];
  cv.line(...legL[0], ...legL[1], st[3]); cv.line(...legR[0], ...legR[1], st[1]); cv.line(14, 48, 18.5, 9, st[2]); cv.line(26, 48, 21.5, 9, st[1]);
  for (let y = 44; y > 12; y -= 6) { const t = (48 - y) / 40; const xl = 13 + 5 * t, xr = 27 - 5 * t; const t2 = (48 - (y - 6)) / 40; cv.line(xl, y, 27 - 5 * t2, y - 6, st[2]); cv.line(xr, y, 13 + 5 * t2, y - 6, st[1]); cv.line(xl, y, xr, y, st[2]); }
  // arms
  cv.rect(9, 12, 22, 2, st[3]); cv.rect(9, 13, 22, 1, st[1]); cv.rect(11, 20, 18, 2, st[3]); cv.rect(11, 21, 18, 1, st[1]); cv.rect(18, 5, 4, 3, st[3]);
  // insulators
  [[10, 14], [30, 14], [12, 22], [28, 22]].forEach(([x, y]) => { cv.rect(x, y, 1, 3, R.teal[3]); cv.set(x, y + 3, R.teal[1]); });
  // wires to edges
  const wires = [[[10, 17], [0, 20]], [[30, 17], [39, 22]], [[12, 25], [0, 28]], [[28, 25], [39, 30]]];
  wires.forEach(([[ax, ay], [bx, by]], k) => { cv.line(ax, ay, bx, by, '#2b2830');
    const t = ((f + k) % 4) / 4; const x = ax + (bx - ax) * (k % 2 ? t : 1 - t), y = ay + (by - ay) * (k % 2 ? t : 1 - t); cv.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, R.yellow[3]); cv.set(Math.round(x), Math.round(y) - 1, R.yellow[4]); });
  // warning sign
  cv.rect(18, 36, 4, 4, R.yellow[3]); cv.set(20, 37, OUT); cv.set(19, 38, OUT); cv.set(20, 39, OUT);
  return finish(cv); };
// ---------- HOME ----------
S.home = f => { const cv = new Cv(W, H); pad(cv, R.grass);
  // tree
  const ty = f % 2;
  cv.rect(31, 40, 2, 5, R.wood[1]);
  cv.disc(32, 35 - ty * 0.3, 5, (x, y) => { const d = (x - 30) + (y - 33); return bayer(x, y) < 0.2 ? R.green[4] : d < -2 ? R.green[4] : d < 2 ? R.green[3] : R.green[2]; });
  // house body
  box(cv, 1.5, 4, 6, 4.5, 0, 6, R.beige, R.beige, R.beige, { leftFn: (x, y) => y % 2 ? R.beige[3] : R.beige[4], rightFn: (x, y) => y % 2 ? R.beige[1] : R.beige[2], topFn: R.beige[3] });
  // gable roof (ridge along u)
  const z0 = 6, rh = 5; const A = P(1.5, 4, z0), B = P(7.5, 4, z0), C = P(7.5, 8.5, z0), D = P(1.5, 8.5, z0), r1 = P(1.5, 6.25, z0 + rh), r2 = P(7.5, 6.25, z0 + rh);
  cv.poly([D, C, r2, r1], (x, y) => (y % 2 ? R.red[3] : R.red[2]));
  cv.poly([A, B, r2, r1], (x, y) => (y % 2 ? R.red[2] : R.red[1]));
  cv.poly([B, C, r2], (x, y) => (y % 2 ? R.beige[1] : R.beige[2]));
  cv.line(...r1, ...r2, R.red[4]);
  // windows & door (lit, flicker)
  const lit = f === 2 ? R.yellow[4] : R.yellow[3];
  windowsL(cv, 2.5, 7, 8.5, 3, lit, 2.5);
  const [dx, dy] = P(7.5, 7.3, 0); cv.rect(dx - 3, dy - 4, 2, 4, R.wood[1]);
  // chimney + smoke
  const [cx, cy] = P(3, 5, 10); cv.rect(cx, cy - 3, 2, 4, R.brick[2]);
  puff(cv, cx + 1 + (f % 2), cy - 6 - (f % 4) * 0.6, 1.6, R.steam);
  return finish(cv); };

// ---------- OIL ----------
S.oil = f => { const cv = new Cv(W, H); pad(cv, R.dirt);
  cyl(cv, 30, 38, 1.8, 18, R.white, R.conc[0]); cv.rect(28, 21, 4, 2, R.maroon[3]);
  [[31, 15, 2.4], [33, 11, 2.8], [30, 8, 2.2]].forEach(([x, y, r], k) => { const p = (f + k) % 4; puff(cv, x + (p % 2), y - p + 1, r, R.smoke); });
  box(cv, 0.8, 0.8, 4, 3.2, 0, 8, R.conc, R.conc, R.conc, { leftFn: (x, y) => (y % 3 ? R.conc[3] : R.conc[2]), rightFn: R.conc[1], topFn: R.steel[3] });
  [[10, 47, 5, 7], [30, 48, 5, 7], [20, 52, 5, 7]].forEach(([x, y, r, h], k) => { cyl(cv, x, y, r, h, R.white, R.white[3]);
    cv.ellipse(x, y - h, r - 1.2, (r - 1.2) / 2, R.white[2]);
    for (let xx = Math.floor(x - r); xx <= x + r; xx++) { const yy = y - 3 + Math.round(Math.sqrt(Math.max(0, 1 - ((xx + 0.5 - x) / r) ** 2)) * r / 2); if (cv.get(xx, yy)) { cv.set(xx, yy, xx < x ? R.maroon[3] : R.maroon[2]); } }
    if ((f + k) % 4 === 0) cv.set(x + 1, y - h - 1, R.yellow[4]); });
  return finish(cv); };
// ---------- GEOTHERMAL ----------
S.geo = f => { const cv = new Cv(W, H); pad(cv, R.dirt);
  [[9, 47], [31, 47], [20, 53]].forEach(([x, y]) => cv.ellipse(x, y, 4, 2, (xx, yy) => (bayer(xx, yy) < 0.4 ? R.lava[3] : R.lava[2])));
  // cooling cells (back) with big plume
  box(cv, 1, 0.6, 4.2, 2.6, 0, 7, R.conc, R.conc, R.conc, { leftFn: (x, y) => (x % 3 === 0 ? R.conc[2] : R.conc[3]), rightFn: R.conc[1], topFn: R.steel[2] });
  // turbine hall
  box(cv, 5.4, 1, 3.4, 3.4, 0, 7, R.lava, R.beige, R.beige, { leftFn: (x, y) => (x % 3 === 0 ? R.beige[3] : R.beige[4]), rightFn: R.beige[1], topFn: (x, y) => ((x + y) % 4 === 0 ? R.lava[2] : R.lava[3]) });
  // pipe to wells
  for (let x = 9; x <= 31; x++) { const y = 46; cv.set(x, y - 1, R.steel[4]); cv.set(x, y, R.steel[2]); }
  [[9, 47], [31, 47], [20, 53]].forEach(([x, y]) => { cv.rect(x - 1, y - 4, 3, 4, R.steel[3]); cv.set(x + 1, y - 4, R.steel[1]); cv.set(x, y - 5, R.lava[4]); });
  [[17, 24, 3.4], [21, 19, 4], [16, 14, 3.2], [9, 39, 2], [31, 39, 2]].forEach(([x, y, r], k) => { const p = (f + k) % 4; puff(cv, x + (p % 2), y - p * 1.1 + 1, r + (k < 3 && p === 2 ? 0.5 : 0), R.steam); });
  return finish(cv); };
// ---------- BATTERY STORAGE ----------
S.storage = f => { const cv = new Cv(W, H); pad(cv, R.conc);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) { const u = 0.8 + col * 4.4, v = 1 + row * 2.8;
    box(cv, u, v, 3.8, 1.8, 0, 4, R.white, R.white, R.white, { leftFn: (x, y) => (x % 4 === 0 ? R.white[2] : R.white[3]), rightFn: R.white[1], topFn: R.white[4] });
    // charge LEDs
    for (let i = 0; i < 3; i++) { const [x, y] = P(u + 0.8 + i * 1.1, v + 1.8, 2); const on = ((f + row + col) % 4) > i; cv.set(x, y, on ? R.cyan[4] : R.cyan[1]); cv.set(x + 1, y, on ? R.cyan[3] : R.cyan[0]); } }
  // inverter + stripe
  box(cv, 7.6, 8.4, 1.6, 1.2, 0, 3, R.yellow, R.conc, R.conc, { leftFn: R.conc[3], rightFn: R.conc[1], topFn: R.yellow[3] });
  return finish(cv); };
// ---------- CITIES ----------
const hsh = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const GLASS = { blue: ['#1b2a44', '#2c4468', '#46668f', '#7393b0', '#b4cde0'], teal: ['#123a3e', '#1d5a5e', '#2f8288', '#5fb0b2', '#a6dcd8'], dark: ['#15161d', '#262a36', '#3d4352', '#5c6476', '#8a93a6'] };
function tower(cv, f, u, v, du, dv, h, ramp, opt = {}) {
  const lit = (x, y) => hsh(x, y) < 0.22 || hsh(x, y, f + 1) < 0.07;
  const win = (shade, wall) => (x, y) => { if (y % 3 === 0) return wall; if (x % 2 === 1) return wall; return lit(x, y) ? '#ffe08a' : shade; };
  box(cv, u, v, du, dv, 0, h, ramp, ramp, ramp, { leftFn: win(ramp[2], ramp[3]), rightFn: win(ramp[0], ramp[1]), topFn: opt.top || ramp[3] });
  if (opt.antenna) { const [x, y] = P(u + du / 2, v + dv / 2, h); cv.line(x, y, x, y - 7, '#8a93a6'); cv.set(x, y - 8, f < 2 ? '#ff5a4a' : '#8a1c1c'); }
  if (opt.crown) { const [x, y] = P(u + du / 2, v + dv / 2, h); cv.rect(x - 1, y - 3, 3, 3, ramp[4]); cv.set(x, y - 4, ramp[4]); }
}
S.metro = f => { const cv = new Cv(W, H);
  // asphalt pad with street grid
  const pts = [P(0, 0), P(9.5, 0), P(9.5, 9.5), P(0, 9.5)];
  cv.poly(pts, (x, y) => (bayer(x, y) < 0.1 ? '#5c5c66' : '#47474f'));
  for (const k of [3.2, 6.4]) { for (let t = 0; t <= 9.5; t += 0.5) { let [x, y] = P(k, t); cv.set(x, y, '#9a9aa4'); [x, y] = P(t, k); cv.set(x, y, '#9a9aa4'); } }
  for (let x = 1; x <= 38; x++) { const yb = x <= 20 ? 43 + Math.floor((x - 1) / 2) + 1 : 53 - Math.floor((x - 20) / 2); cv.set(x, yb, '#34323f'); cv.set(x, yb + 1, '#1a1420'); }
  cv.isoLine(20, 34, 10, 1, '#6c6c76'); cv.isoLine(19, 34, 10, -1, '#6c6c76');
  // buildings back to front
  tower(cv, f, 0.6, 0.6, 2.3, 2.3, 26, GLASS.blue, { crown: true });
  tower(cv, f, 4.0, 0.5, 2.0, 2.0, 20, R.conc);
  tower(cv, f, 7.0, 0.8, 1.9, 1.9, 13, R.brick);
  tower(cv, f, 0.7, 3.9, 2.0, 2.0, 16, R.beige);
  tower(cv, f, 3.8, 3.7, 2.4, 2.4, 36, GLASS.dark, { antenna: true });
  tower(cv, f, 7.1, 3.9, 1.8, 2.0, 22, GLASS.teal);
  tower(cv, f, 0.8, 7.2, 1.8, 1.6, 8, R.brick, { top: R.red[2] });
  tower(cv, f, 3.9, 7.0, 2.2, 1.8, 11, R.conc);
  tower(cv, f, 7.2, 7.0, 1.7, 1.7, 15, GLASS.blue);
  // street lights / cars
  const cx = (f * 2) % 8; { const [x, y] = P(6.4, 0.6 + cx); cv.set(x, y, '#ffd23f'); cv.set(x + 1, y, '#ffd23f'); }
  { const [x, y] = P(1 + cx, 3.2); cv.set(x, y, '#ff5a4a'); }
  return finish(cv); };
S.town = f => { const cv = new Cv(W, H); pad(cv, R.grass);
  // main street
  for (let t = 0; t <= 9.5; t += 0.5) { const [x, y] = P(t, 4.6); cv.set(x, y, '#8a8478'); cv.set(x + 1, y, '#8a8478'); }
  // water tower (back)
  { const [x, y] = P(1.6, 1.4, 0); cv.line(x - 3, y, x - 2, y - 12, R.steel[2]); cv.line(x + 3, y, x + 2, y - 12, R.steel[1]); cyl(cv, x, y - 12, 4, 5, R.white, R.white[2]); cv.rect(x - 3, y - 15, 3, 2, R.teal[3]); }
  // church with steeple
  box(cv, 5.4, 0.8, 2.2, 3.2, 0, 7, R.red, R.white, R.white, { leftFn: (x, y) => (y % 4 === 0 && x % 3 === 0 ? '#5f9ac8' : R.white[4]), rightFn: R.white[2], topFn: R.red[2] });
  { const [x, y] = P(6.5, 1.2, 7); cv.rect(x - 1, y - 6, 3, 6, R.white[3]); cv.poly([[x - 2, y - 6], [x + 3, y - 6], [x + 0.5, y - 13]], R.red[2]); cv.set(x, y - 14, '#ffd23f'); }
  // shops along the street
  [[0.8, 5.4, '#c4663f'], [3.0, 5.6, '#7393b0'], [5.2, 5.6, '#d8c094'], [7.4, 5.4, '#9c4632']].forEach(([u, v, c], k) => {
    const ramp = [R.beige[0], R.beige[1], R.beige[2], R.beige[3], R.beige[4]];
    box(cv, u, v, 1.8, 1.8, 0, 5 + (k % 2) * 2, ramp, ramp, ramp, { leftFn: (x, y) => (y % 3 === 1 && x % 2 === 0 ? (hsh(x, y, f) < 0.3 ? '#ffe08a' : '#4f6a87') : R.beige[4]), rightFn: R.beige[2], topFn: c }); });
  // trees
  [[3.2, 1.6], [2.6, 8.4], [8.6, 8.6]].forEach(([u, v]) => { const [x, y] = P(u, v); cv.rect(x, y - 3, 1, 3, R.wood[1]); cv.disc(x + 0.5, y - 5, 2.6, (xx, yy) => (bayer(xx, yy) < 0.25 ? R.green[4] : R.green[3])); });
  return finish(cv); };
const names = Object.keys(S);
const sheet = new Cv(W * 4 + 3 * 4, (H + 4) * names.length);
names.forEach((n, i) => { const frames = [0, 1, 2, 3].map(k => S[n](k)); frames.forEach((fr, k) => sheet.blit(fr, k * (W + 4), i * (H + 4)));
  savePng(frames[0], `../docs/sprites/still/${n}.png`); saveGif(frames, `../docs/sprites/${n}.gif`, n === 'wind' ? 110 : 180); });
// preview on a mid background at 4x
const bg = new Cv(sheet.w, sheet.h); bg.rect(0, 0, bg.w, bg.h, '#5c7a8a'); bg.blit(sheet, 0, 0); savePng(bg, 'out/preview.png', 4);
console.log('ok', names.join(','));
// opaque bounding boxes (union of frames) per kind, frame coords
import { writeFileSync as wfs } from 'fs';
const bb = {};
names.forEach(n => { let x0 = 99, y0 = 99, x1 = -1, y1 = -1; [0, 1, 2, 3].forEach(k => { const c = S[n](k); for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.get(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }); bb[n] = [x0, y0, x1 + 1, y1 + 1]; });
wfs('../docs/sprites/bbox.json', JSON.stringify(bb)); console.log(JSON.stringify(bb));
