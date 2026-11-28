// Pre-render the whole-map terrain for each "world" (lower 48, Alaska, Hawaii) into raw RGBA frames + metadata.
// Then tiles.py cuts them into PNG tiles in ../docs/terrain. Usage (from tools/): node terrain_tiles.mjs && python3 tiles.py
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { feature } from 'topojson-client';
await import('../docs/terrain.js');
const OUT = process.argv[2] || 'out/terrain'; mkdirSync(OUT, { recursive: true });
const geo = JSON.parse(readFileSync('../docs/data/geo.json'));
const st = feature(geo.states, geo.states.objects.states);
const TILT = 0.72, SLAB = 10;
export const WORLDS = {
  L48: { lon: [-126, -66], lat: [23.6, 50.4], K: 64, small: 16 },
  AK: { lon: [-170.5, -129.5], lat: [51.2, 71.8], K: 36, small: 12 },
  HI: { lon: [-160.6, -154.5], lat: [18.6, 22.5], K: 150, small: 50 },
  PR: { lon: [-67.6, -64.3], lat: [17.4, 18.9], K: 150, small: 50 }
};
const meta = {};
for (const [name, w] of Object.entries(WORLDS)) {
  const lon0 = (w.lon[0] + w.lon[1]) / 2, lat0 = (w.lat[0] + w.lat[1]) / 2, c = Math.cos(lat0 * Math.PI / 180);
  const mk = K => ({ lon0, lat0, K, TILT, W: Math.round((w.lon[1] - w.lon[0]) * c * K), H: Math.round((w.lat[1] - w.lat[0]) * K * TILT) });
  const v = mk(w.K), t0 = Date.now();
  const r = globalThis.Terrain.render(geo, st, v, SLAB);
  r.frames.forEach((f, i) => writeFileSync(`${OUT}/${name}_${i}.rgba`, Buffer.from(f.buffer)));
  const vs = mk(w.small), rs = globalThis.Terrain.render(geo, st, vs, 0);
  writeFileSync(`${OUT}/${name}_small.rgba`, Buffer.from(rs.frames[0].buffer));
  meta[name] = { lon0, lat0, K: w.K, TILT, W: r.W, MH: r.MH, H: r.H, SLAB,
    small: { K: w.small, W: rs.W, H: rs.H },
    stateLabels: r.stateLabels.map(s => ({ ...s, x: +s.x.toFixed(1), y: +s.y.toFixed(1) })),
    cities: r.cityPx.map(c => ({ ...c, x: +c.x.toFixed(1), y: +c.y.toFixed(1) })) };
  console.log(name, r.W + 'x' + r.H, 'small', rs.W + 'x' + rs.H, Date.now() - t0, 'ms', r.stateLabels.length, 'states', r.cityPx.length, 'cities');
}
writeFileSync(`${OUT}/worlds.json`, JSON.stringify(meta));
