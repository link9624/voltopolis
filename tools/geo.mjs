// Build docs/data/geo.json: US states (us-atlas), Canada + Mexico land (world-atlas) and North American lakes (Natural Earth).
// Usage (from tools/): node geo.mjs
import { writeFileSync, mkdirSync } from 'fs';
import { createRequire } from 'module';
import { feature } from 'topojson-client';
const require = createRequire(import.meta.url);
const OUT = '../docs/data'; mkdirSync(OUT, { recursive: true });

// ---------- geography ----------
const simplify = (ring, tol) => { // radial-distance thinning, keeps closure
  const out = [ring[0]]; for (let i = 1; i < ring.length - 1; i++) { const p = ring[i], q = out[out.length - 1]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) >= tol) out.push(p); }
  out.push(ring[ring.length - 1]); return out.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]); };
const ringsOf = g => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
// US states: keep topojson, it's compact
const us = require('us-atlas/states-10m.json');
// Canada + Mexico land
const w = require('world-atlas/countries-50m.json'); const cs = feature(w, w.objects.countries).features.filter(f => ['124', '484'].includes(f.id));
const foreign = []; cs.forEach(f => ringsOf(f.geometry).forEach(poly => { const p = poly.map(r => simplify(r, 0.03)).filter(r => r.length > 3); if (p.length) foreign.push(p); }));
// North American lakes
const lakes = []; const L = require('@geo-maps/earth-lakes-10m')();
const geoms = L.type === 'GeometryCollection' ? L.geometries : L.features.map(f => f.geometry);
geoms.forEach(g => ringsOf(g).forEach(poly => { const r0 = poly[0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; r0.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  if (x1 < -170 || x0 > -60 || y1 < 17 || y0 > 56) return; if ((x1 - x0) + (y1 - y0) < (y0 > 49 ? 1.2 : 0.3)) return;
  const p = poly.map(r => simplify(r, 0.025)).filter(r => r.length > 3); if (p.length) lakes.push(p); }));
writeFileSync(OUT + '/geo.json', JSON.stringify({ states: us, foreign, lakes }));
console.log('foreign polys', foreign.length, 'lakes', lakes.length, 'geo bytes', JSON.stringify({ states: us, foreign, lakes }).length);
