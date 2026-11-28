(() => {
'use strict';
// ---------- constants ----------
// The map is one pre-rendered "world" (lower 48, Alaska, Hawaii or Puerto Rico) in base pixels; zoom scales it.
let W = 3067, MH = 1235, H = 1245;
const BASE_LEVELS = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4]; // plus a fit-to-screen region view below these
const SCALE = { 0.5: 0.5, 0.75: 0.5, 1: 0.5, 1.5: 0.75, 2: 1, 2.5: 1, 3: 1, 3.5: 1.5, 4: 1.5 };
const MAX_REG = 260, MAX_IMP = 200, MAX_OTHER = 420, LINES = 12, IMP_MIN = 0.005;
const RSHORT = { CAN: 'Canada', MEX: 'Mexico', AKGD: 'Alaska Railbelt', AKMS: 'Rural Alaska', AZNM: 'Southwest', CAMX: 'California', ERCT: 'Texas (ERCOT)', FRCC: 'Florida', HIMS: 'Maui, Hawaiʻi & Kauaʻi', HIOA: 'Oʻahu', MROE: 'East Wisconsin', MROW: 'Upper Midwest', NEWE: 'New England', NWPP: 'Northwest', NYCW: 'NYC & Westchester', NYLI: 'Long Island', NYUP: 'Upstate NY', PRMS: 'Puerto Rico', RFCE: 'Mid-Atlantic', RFCM: 'Michigan', RFCW: 'Ohio Valley', RMPA: 'Rockies', SPNO: 'Kansas & W. Missouri', SPSO: 'Southern Plains', SRMV: 'Mississippi Valley', SRMW: 'Missouri & Illinois', SRSO: 'Deep South', SRTV: 'Tennessee Valley', SRVC: 'Virginia & Carolinas' };
const FUELS = {
  gas: { l: 'Natural gas', c: '#ff9f3f', sp: 'gas' }, coal: { l: 'Coal', c: '#6e6259', sp: 'coal' }, nuclear: { l: 'Nuclear', c: '#9b7bea', sp: 'nuclear', wk: 'nuclear generating station' },
  hydro: { l: 'Hydro', c: '#3a8fd6', sp: 'hydro', wk: 'dam' }, wind: { l: 'Wind', c: '#22c3b0', sp: 'wind', wk: 'wind farm' }, solar: { l: 'Solar', c: '#f2c418', sp: 'solar', wk: 'solar farm' },
  oil: { l: 'Oil', c: '#9b2f45', sp: 'oil' }, biomass: { l: 'Biomass', c: '#5aa04a', sp: 'biomass' }, waste: { l: 'Waste-to-energy', c: '#c77d9a', sp: 'waste' },
  geo: { l: 'Geothermal', c: '#e2563b', sp: 'geo' }, other: { l: 'Other fossil fuel', c: '#8a7f8f', sp: 'gas' }, storage: { l: 'Battery storage', c: '#7fd6e8', sp: 'storage' }
};
const MIXGROUP = { gas: 'gas', coal: 'coal', nuclear: 'nuclear', hydro: 'hydro', wind: 'wind', solar: 'solar', oil: 'oil', biomass: 'other', waste: 'other', geo: 'other', other: 'other', storage: null };
const GROUPS = { gas: { l: 'Natural gas', c: '#ff9f3f', sp: 'gas' }, coal: { l: 'Coal', c: '#6e6259', sp: 'coal' }, nuclear: { l: 'Nuclear', c: '#9b7bea', sp: 'nuclear' }, hydro: { l: 'Hydro', c: '#3a8fd6', sp: 'hydro', wk: 'dam' }, wind: { l: 'Wind', c: '#22c3b0', sp: 'wind', wk: 'wind farm' }, solar: { l: 'Solar', c: '#f2c418', sp: 'solar', wk: 'solar farm' }, oil: { l: 'Oil', c: '#9b2f45', sp: 'oil' }, other: { l: 'Biomass, geothermal & other', c: '#5aa04a', sp: 'biomass' } };
const LINE_COLOR = { gas: '#ff9f3f', coal: '#2a2730', nuclear: '#c4b0ff', hydro: '#7fc2ff', wind: '#5ff0dc', solar: '#ffd23f', oil: '#c0405c', other: '#8be07a' };

const $ = s => document.querySelector(s);
// version: set once in index.html (<meta name="app-version">), shown wherever [data-version] appears
const VERSION = (document.querySelector('meta[name=app-version]') || {}).content || '';
document.querySelectorAll('[data-version]').forEach(e => { e.textContent = 'v' + VERSION; });
const el = (tag, attrs = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } kids.forEach(k => e.append(k)); return e; };
const fmt = n => Math.round(n).toLocaleString('en-US');
const hav = (a, b, c, d) => { const R = 3958.8, t = Math.PI / 180, dl = (c - a) * t, dn = (d - b) * t; const h = Math.sin(dl / 2) ** 2 + Math.cos(a * t) * Math.cos(c * t) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); };
const phone = () => matchMedia('(max-width: 760px)').matches;

// ---------- data ----------
let GEO = null, STATES = null, PLANTS = null, BBOX = null, REGIONS = null, UTILS = null, WORLDS = null, FLOWS = null, PRICES = null; const ZIPS = {};
const loadJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
const fontsReady = document.fonts ? Promise.all([document.fonts.load('700 16px "Pixelify Sans"'), document.fonts.load('600 14px "Pixelify Sans"'), document.fonts.load('16px VT323')]).catch(() => {}) : Promise.resolve();
const base = Promise.all([loadJSON('data/geo.json'), loadJSON('data/plants.json'), loadJSON('data/regions.json'), loadJSON('data/utilities.json'), loadJSON('sprites/bbox.json'), loadJSON('data/worlds.json'), loadJSON('data/flows.json').catch(() => ({ regions: {} })), loadJSON('data/prices.json').catch(() => null), fontsReady]).then(([g, p, rg, u, b, w, fl, pr]) => {
  GEO = g; STATES = topojson.feature(g.states, g.states.objects.states); BBOX = b; REGIONS = rg; UTILS = u; WORLDS = w; FLOWS = fl; PRICES = pr;
  PLANTS = p.plants.map(([name, fuel, mw, lat, lon, gwh, owner, year, ri, eia, st], i) => ({ i, name, fuel, mw, lat, lon, gwh, owner, year, rg: p.regions[ri], eia, st }));
  PLANTS.source = p.source;
  REGION_GEN = {}; PLANTS.forEach(q => { if (MIXGROUP[q.fuel] && q.gwh > 0) REGION_GEN[q.rg] = (REGION_GEN[q.rg] || 0) + q.gwh; });
  return true; });
let REGION_GEN = {};
// how much of the power used at the selected ZIP a plant supplies (annual 2023 estimate). A grid region pools its power, so every
// home in it gets the same blend: an in-region plant's share of the region's output x the part of the region's use made locally;
// a plant in a region we import from: its share of that region's output x that region's share of our use.
function zipShare(p) {
  const R = S.region, F = R && R.FL, imp = F && !F.island ? F.imp : 0;
  if (p.fuel === 'storage') return { how: 'storage', v: 0 };
  if (!MIXGROUP[p.fuel] || !(p.gwh > 0)) return { how: 'idle', v: 0 };
  if (p.inRegion) return { how: 'in', v: p.share * (1 - imp), reg: p.share, local: 1 - imp };
  const src = F && F.from ? F.from.find(([c]) => c === p.rg) : null;
  if (!src || !REGION_GEN[p.rg]) return { how: 'out', v: 0 };
  return { how: 'imp', v: p.gwh / REGION_GEN[p.rg] * src[1], reg: p.gwh / REGION_GEN[p.rg], f: src[1] };
}
const sharePct = v => v >= 0.01 ? (v * 100).toFixed(1) + '%' : v >= 0.0001 ? (v * 100).toFixed(2) + '%' : v >= 0.00001 ? (v * 100).toFixed(3) + '%' : 'under 0.001%';
async function lookupZip(z) { const d = z[0]; if (!ZIPS[d]) ZIPS[d] = await loadJSON('data/zips/' + d + '.json'); const r = ZIPS[d][z];
  return r ? { zip: z, lat: r[0], lon: r[1], city: r[2], st: r[3], utils: (r[4] || []).map(([id, rg, pred]) => ({ id, rg, pred: !!pred, name: UTILS[id] || (rg === 'PRMS' ? 'PREPA (operated by LUMA Energy)' : 'Utility #' + id) })) } : null; }
// point-in-polygon fallback when a ZIP has no utility record
function regionAt(lon, lat) { const inRing = (r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c; } return c; };
  for (const [code, R] of Object.entries(REGIONS)) for (const poly of R.geo || []) if (inRing(poly[0]) && !poly.slice(1).some(inRing)) return code; return null; }
const ALIAS = { 'Virginia Electric & Power Co': 'Dominion Energy Virginia', 'Northern Virginia Elec Coop': 'NOVEC', 'Consolidated Edison Co-NY Inc': 'Con Edison', 'Commonwealth Edison Co': 'ComEd', 'Public Service Co of Colorado': 'Xcel Energy', 'Northern States Power Co - Minnesota': 'Xcel Energy', 'Pacific Gas & Electric Co.': 'PG&E', 'Southern California Edison Co': 'Southern California Edison', 'San Diego Gas & Electric Co': 'SDG&E', 'Florida Power & Light Co': 'Florida Power & Light (FPL)', 'Duke Energy Carolinas, LLC': 'Duke Energy Carolinas', 'Duke Energy Progress - (NC)': 'Duke Energy Progress', 'Duke Energy Florida, LLC': 'Duke Energy Florida', 'Duke Energy Indiana, LLC': 'Duke Energy Indiana', 'Arizona Public Service Co': 'APS', 'City of Seattle - (WA)': 'Seattle City Light', 'Puget Sound Energy Inc': 'Puget Sound Energy', 'Hawaiian Electric Co Inc': 'Hawaiian Electric', 'CenterPoint Energy Houston Electric LLC': 'CenterPoint Energy', 'Oncor Electric Delivery [Energy Future Holdings Corp]': 'Oncor', 'PECO Energy Co': 'PECO', 'Baltimore Gas & Electric Co': 'BGE', 'Potomac Electric Power Co': 'Pepco', 'Los Angeles Department of Water & Power': 'LADWP', 'DTE Electric Company': 'DTE Energy', 'Consumers Energy Co - (MI)': 'Consumers Energy', 'Union Electric Co - (MO)': 'Ameren Missouri', 'Ameren Illinois Company': 'Ameren Illinois', 'Niagara Mohawk Power Corp.': 'National Grid (NY)', 'Massachusetts Electric Co': 'National Grid (MA)', 'NSTAR Electric Company': 'Eversource (MA)', 'Connecticut Light & Power Co': 'Eversource (CT)', 'Public Service Co of NH': 'Eversource (NH)', 'Public Service Elec & Gas Co': 'PSE&G', 'Jersey Central Power & Lt Co': 'JCP&L', 'Ohio Edison Co': 'Ohio Edison', 'Appalachian Power Co': 'Appalachian Power', 'Ohio Power Co': 'AEP Ohio', 'Tennessee Valley Authority': 'TVA', 'Georgia Power Co': 'Georgia Power', 'Alabama Power Co': 'Alabama Power', 'PacifiCorp': 'PacifiCorp (Pacific Power / Rocky Mountain Power)', 'City & County of San Francisco': 'SF Public Utilities Commission', 'Long Island Power Authority': 'PSEG Long Island (LIPA)', 'Dominion Energy South Carolina, Inc': 'Dominion Energy South Carolina', 'Evergy Kansas Central, Inc': 'Evergy', 'Evergy Metro': 'Evergy', 'Salt River Project': 'SRP', 'Nevada Power Co': 'NV Energy', 'Sierra Pacific Power Co': 'NV Energy', 'Portland General Electric Co': 'Portland General Electric', 'City of Memphis': 'MLGW (Memphis Light, Gas & Water)', 'Entergy Arkansas LLC': 'Entergy Arkansas', 'Entergy Louisiana LLC': 'Entergy Louisiana', 'Entergy Texas Inc.': 'Entergy Texas', 'Entergy Mississippi LLC': 'Entergy Mississippi', 'MidAmerican Energy Co': 'MidAmerican Energy', 'Interstate Power and Light Co': 'Alliant Energy (IPL)', 'Wisconsin Power & Light Co': 'Alliant Energy (WPL)', 'Wisconsin Electric Power Co': 'We Energies', 'Oklahoma Gas & Electric Co': 'OG&E', 'Public Service Co of Oklahoma': 'PSO', 'Southwestern Electric Power Co': 'SWEPCO', 'Kentucky Utilities Co': 'Kentucky Utilities (LG&E/KU)', 'Monongahela Power Co': 'Mon Power', 'West Penn Power Company': 'West Penn Power', 'Pennsylvania Electric Co': 'Penelec', 'Metropolitan Edison Co': 'Met-Ed', 'New York State Elec & Gas Corp': 'NYSEG', 'Central Maine Power Co': 'Central Maine Power', 'Green Mountain Power Corp': 'Green Mountain Power', 'Delmarva Power': 'Delmarva Power', 'Avista Corp': 'Avista', 'NorthWestern Energy LLC - (MT)': 'NorthWestern Energy', 'Otter Tail Power Co': 'Otter Tail Power', 'Dayton Power & Light Co': 'AES Ohio', 'Indiana Michigan Power Co': 'Indiana Michigan Power', 'Kentucky Power Co': 'Kentucky Power', 'Duquesne Light Co': 'Duquesne Light', 'PPL Electric Utilities Corp': 'PPL Electric' };
const uName = u => ALIAS[u.name] || u.name.replace(/\s*-\s*\([A-Z]{2}\)$/, '');
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
// guided tour state (the tour itself is further down)
const T = { on: false, i: 0, steps: [], saved: null, busy: false, last: null, min: false };
function nearestZip(lat, lon) { let best = null, bd = 1e9; for (const d of Object.keys(ZIPS)) for (const [z, r] of Object.entries(ZIPS[d])) { const dd = (r[0] - lat) ** 2 + ((r[1] - lon) * Math.cos(lat * Math.PI / 180)) ** 2; if (dd < bd) { bd = dd; best = { zip: z, lat: r[0], lon: r[1], city: r[2], st: r[3] }; } } return best; }

// ---------- state ----------
const S = { util: null, rcode: null, place: null, zoom: 1.5, sel: null, selRegion: null, filter: null, lines: true, names: true, anim: true, scope: ['r', 'i', 'a'].includes(store.get('vp-scope')) ? store.get('vp-scope') : 'i', region: null, layouts: {}, frame: 0, lv: BASE_LEVELS };
S.tab = store.get('vp-tab') === 'cost' ? 'cost' : 'mix'; S.withImp = store.get('vp-imp') !== '0'; S.real = store.get('vp-real') !== '0'; S.kwh = +store.get('vp-kwh') || null;
const STNAME = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'D.C.', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico' };
const CHOICE = new Set(['CT', 'DE', 'DC', 'IL', 'ME', 'MD', 'MA', 'NH', 'NJ', 'NY', 'OH', 'PA', 'RI', 'TX']); // homes can buy from retail suppliers
const MIXKEY = { coal: 'coal', oil: 'oil', gas: 'gas', nuclear: 'nuclear', hydro: 'hydro', wind: 'wind', solar: 'solar' };
const groupMix = R => { const m = {}; if (R) for (const [k, v] of Object.entries(R.mix)) { const g = MIXKEY[k] || 'other'; m[g] = (m[g] || 0) + v / 100; } return m; };
const topGroup = R => Object.entries(groupMix(R)).sort((a, b) => b[1] - a[1])[0][0];
// region mode is sticky: reaching the fully-zoomed-out view (or tapping Regions) turns it on, and it stays on through zooms
// until Regions is tapped again or a plant is picked
const atFit = () => !!S.rvl && S.rvl.includes(S.zoom);
const isRV = () => !!S.rvl && (S.rmode || atFit());
// which pre-rendered world a ZIP belongs to
const worldOf = p => p.lon < -129 && p.lat > 50 ? 'AK' : p.lon < -150 && p.lat < 25 ? 'HI' : p.lon > -68 && p.lon < -64 && p.lat < 19.5 ? 'PR'
  : p.lon > -128 && p.lon < -65 && p.lat > 24 && p.lat < 50.5 ? 'L48' : null;

// ---------- start screen ----------
const zipForm = $('#zipForm'), zipIn = $('#zip'), zipMsg = $('#zipMsg');
zipForm.addEventListener('submit', e => { e.preventDefault(); go(zipIn.value.trim()); });
document.querySelectorAll('[data-zip]').forEach(b => b.addEventListener('click', () => go(b.dataset.zip)));
$('#locBtn').addEventListener('click', () => {
  if (!navigator.geolocation) { zipMsg.textContent = 'Location is not available in this browser.'; return; }
  zipMsg.textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(async pos => { const { latitude: la, longitude: lo } = pos.coords; await Promise.all('0123456789'.split('').map(d => ZIPS[d] ? 0 : loadJSON('data/zips/' + d + '.json').then(j => { ZIPS[d] = j; })));
    const z = nearestZip(la, lo); if (!z || hav(la, lo, z.lat, z.lon) > 60) { zipMsg.textContent = 'That location looks outside the US.'; return; } zipMsg.textContent = ''; go(z.zip); },
  () => { zipMsg.textContent = 'Could not get your location. Type a ZIP instead.'; }, { timeout: 10000 }); });
async function go(z) {
  if (!/^\d{5}$/.test(z)) { zipMsg.textContent = 'Enter a 5-digit ZIP code.'; return; }
  zipMsg.textContent = 'Building your map…';
  try { await base; const p = await lookupZip(z); if (!p) { zipMsg.textContent = 'ZIP ' + z + ' not found.'; return; }
    if (!worldOf(p)) { zipMsg.textContent = `ZIP ${z} (${p.city}, ${p.st}) is outside the map. Voltopolis covers the 50 states, DC and Puerto Rico.`; return; }
    zipMsg.textContent = ''; openPlace(p); if (location.hash !== '#' + z) history.replaceState(null, '', '#' + z); }
  catch (e) { zipMsg.textContent = 'Could not load data (' + e.message + ').'; }
}
$('#zipBtn').addEventListener('click', () => { $('#app').hidden = true; $('#start').hidden = false; zipIn.value = S.place ? S.place.zip : ''; zipIn.focus(); });

// US background on the start screen
base.then(() => { const r = Terrain.render(GEO, STATES, { lon0: -96.5, lat0: 38.5, K: 7.2, TILT: 0.8, W: 420, H: 230 }, 0); const c = $('#usbg'); c.width = r.W; c.height = r.H;
  c.getContext('2d').putImageData(new ImageData(r.frames[0], r.W, r.H), 0, 0); }).catch(() => {});

// ---------- open a place ----------
function setWorld(wn) {
  const w = WORLDS[wn], c = Math.cos(w.lat0 * Math.PI / 180); S.wname = wn; S.world = w; W = w.W; MH = w.MH; H = w.H; S.tz = null; S.rlist = null;
  S.proj = { fwd: (lon, lat) => [(lon - w.lon0) * c * w.K + W / 2, (w.lat0 - lat) * w.K * w.TILT + MH / 2] };
  const img = (src, cls) => el('img', { src, class: cls, alt: '', draggable: 'false', loading: 'lazy', decoding: 'async' });
  S.tiles = w.tiles.map(([r, c2, tw, th, wave]) => { const b = `terrain/${wn}/${r}_${c2}`;
    return { r, c: c2, w: tw, h: th, imgs: [img(b + '.png', 't0')].concat(wave ? [img(b + '_w1.png', 'w1'), img(b + '_w2.png', 'w2')] : []) }; });
  $('#tw').replaceChildren(...S.tiles.flatMap(t => t.imgs)); $('#small').src = `terrain/${wn}/small.png`;
}
// zoom levels: a fit-to-screen region view, then the fixed plant levels that are bigger than it
function computeLevels() { const fit = Math.round(Math.min(box.clientWidth / W, box.clientHeight / H) * 960) / 1000;
  S.rvl = [fit]; if (fit * 2 < BASE_LEVELS[0] * 0.8) S.rvl.push(Math.round(fit * 2000) / 1000); // narrow screens get a closer region view too
  S.lv = S.rvl.concat(BASE_LEVELS.filter(l => l > S.rvl[S.rvl.length - 1] * 1.25)); }
function openPlace(p, keep) {
  const wn = worldOf(p); if (!wn) return;
  S.place = p; if (!keep) { S.sel = null; S.filter = null; S.selRegion = null; S.rmode = false; } S.layouts = {};
  $('#start').hidden = true; $('#app').hidden = false;
  $('#zipLbl').textContent = p.zip; $('#cityLbl').textContent = p.city + ', ' + p.st;
  document.title = 'Voltopolis — ' + p.city + ', ' + p.st;
  if (S.wname !== wn) setWorld(wn);
  // every plant on this map, with its position and distance from home
  const pr = S.proj, reg = [];
  for (const pl of PLANTS) { const [x, y] = pr.fwd(pl.lon, pl.lat); if (x < 4 || y < 4 || x > W - 4 || y > MH - 4) continue; reg.push({ ...pl, d: hav(p.lat, p.lon, pl.lat, pl.lon), x, y }); }
  S.near = reg; S.home = pr.fwd(p.lon, p.lat);
  const prev = S.zoom, pref = phone() ? 1.5 : 2; computeLevels(); S.zoom = keep && S.lv.includes(prev) ? prev : S.lv.includes(pref) ? pref : (S.lv.find(l => l > pref) || S.lv[S.lv.length - 1]);
  // power company -> grid region
  const saved = store.get('gs-util-' + p.zip), us = p.utils;
  let u = null; if (saved === 'unsure' || saved === 'other') u = null; else if (saved) u = us.find(x => String(x.id) === saved) || null;
  S.utilUnsure = saved === 'unsure'; S.utilOther = saved === 'other';
  applyUtil(u, true);
  closeSheets();
  requestAnimationFrame(() => centerOn(S.home[0], S.home[1]));
  if (us.length > 1 && !saved) setTimeout(openPicker, 350);
  // every newly entered ZIP offers the tour (unless they asked not to be asked)
  if (!keep) setTimeout(() => { if (T.on) endTour(false); setTimeout(maybeTour, 900); }, 0);
}
function applyUtil(u, first) {
  const p = S.place, us = p.utils, pred = us.find(x => x.pred) || us[0] || null;
  S.util = u; const eff = u || pred; S.rcode = eff ? eff.rg : regionAt(p.lon, p.lat);
  const code = S.rcode, R = REGIONS[code] || null;
  S.near.forEach(r => { r.inRegion = r.rg === code; });
  const inRegion = S.near.filter(r => r.inRegion && MIXGROUP[r.fuel]);
  const totGwh = inRegion.reduce((a, r) => a + Math.max(0, r.gwh), 0) || 1;
  S.near.forEach(r => { r.share = r.inRegion && MIXGROUP[r.fuel] ? Math.max(0, r.gwh) / totGwh : 0; });
  const mix = groupMix(R);
  // what gets drawn: your region's plants by size (biggest 12 always), then, with "All plants", everyone else's
  const wt = r => r.fuel === 'storage' ? r.mw * 1.5 : Math.max(0, r.gwh) + r.mw * 0.05;
  const top = inRegion.slice().sort((a, b) => b.gwh - a.gwh).slice(0, LINES), topSet = new Set(top.map(r => r.i));
  const allReg = S.near.filter(r => r.inRegion);
  const regCand = top.concat(allReg.filter(r => !topSet.has(r.i)).sort((a, b) => wt(b) - wt(a))).slice(0, MAX_REG);
  // regions this one imported from in 2023 (EIA-930 estimate); their plants count as "contributing"
  const FL = (FLOWS.regions || {})[code] || null, impFrom = FL && FL.from ? FL.from.filter(([c, v]) => v >= IMP_MIN) : [], impSet = new Set(impFrom.map(([c]) => c));
  S.near.forEach(r => { r.imp = !r.inRegion && impSet.has(r.rg); });
  const impCand = S.near.filter(r => r.imp).sort((a, b) => wt(b) - wt(a)).slice(0, MAX_IMP);
  const othCand = S.near.filter(r => !r.inRegion && !r.imp).sort((a, b) => wt(b) - wt(a)).slice(0, MAX_OTHER);
  S.region = { inRegion, allReg, regCand, impCand, othCand, top, topIds: topSet, mix, code, R, FL, impFrom, impSet, home: S.home };
  S.layouts = {}; S.outline = null;
  if (S.sel != null && !shown(S.near.find(r => r.i === S.sel))) S.sel = null;
  buildMix(); buildLegend(); render(); renderQuery();
}
clearInterval(S.wt); S.wt = setInterval(() => { if (!S.anim || document.hidden || !S.tiles) return; S.frame = (S.frame + 1) % 3; $('#tw').dataset.f = S.frame; }, 450);
// which plants a scope draws: r = your region, i = + regions you import from, a = everything
const shown = p => !!p && (p.inRegion || (p.imp && S.scope !== 'r') || S.scope === 'a');
const cat = p => p.inRegion ? 'in' : p.imp ? 'imp' : 'out';
function setScope(v) { S.scope = v; store.set('vp-scope', v);
  document.querySelectorAll('#scope .btn').forEach(b => b.classList.toggle('on', b.dataset.s === v));
  if (S.sel != null && !shown(S.near && S.near.find(r => r.i === S.sel))) S.sel = null;
  if (S.region) { buildMix(); buildLegend(); render(); renderQuery(); } }

// ---------- layout (collision-free, per zoom) ----------
const measure = (() => { const sp = document.createElement('span'), cache = new Map(); sp.style.cssText = 'position:absolute;left:-9999px;top:-9999px;white-space:nowrap;visibility:hidden'; document.body.append(sp);
  return (t, font) => { const k = font + '|' + t; if (cache.has(k)) return cache.get(k); sp.style.font = font; sp.textContent = t; const w = sp.getBoundingClientRect().width; cache.set(k, w); return w; }; })();
const hit = (a, b, pad) => a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad;
// bucket grid so collision checks stay fast with hundreds of sprites across the whole country
function Grid(cs) { const m = new Map(), key = (x, y) => (x + 4096) * 65536 + (y + 4096);
  const each = (b, pad, fn) => { const x0 = Math.floor((b.x0 - pad) / cs), x1 = Math.floor((b.x1 + pad) / cs), y0 = Math.floor((b.y0 - pad) / cs), y1 = Math.floor((b.y1 + pad) / cs);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (fn(key(x, y))) return true; return false; };
  return { add(b, it) { each(b, 0, k => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(it); }); },
    any(b, pad, test) { return each(b, pad, k => { const a = m.get(k); return !!a && a.some(test); }); } }; }
function layout(z) {
  const key = z + (phone() ? 'p' : 'd') + S.scope + (S.filter || ''); if (S.layouts[key]) return S.layouts[key];
  // with a fuel filter on, matching plants are placed first and only group with each other, so a lit sprite is always that fuel
  const fm = p => !S.filter || MIXGROUP[p.fuel] === S.filter;
  const s = SCALE[z] || 0.5, showNames = s >= 0.75, tagFs = phone() ? 15 : 17, R = S.region, T = S.world, isMax = z === S.lv[S.lv.length - 1];
  const tagFont = tagFs + 'px VT323, monospace', states = [], cities = [];
  const stFs = Math.max(10, Math.min(20, Math.round(5 + z * 4))), full = z >= 1.5;
  const Wz = W * z, Hz = MH * z, placed = [], sw = 40 * s, gP = Grid(96), gO = Grid(96);
  const inMap = b => b.x0 >= 2 && b.x1 <= Wz - 2 && b.y0 >= 2 && b.y1 <= Hz - 2;
  const free = (b, padO = 2) => inMap(b) && !gP.any(b, 3, q => hit(b, q.box, 3)) && !gO.any(b, padO, o => hit(b, o, padO));
  const put = q => { placed.push(q); gP.add(q.box, q); }, obst = b => gO.add(b, b);
  const ringsTo = (r0, r1, step, n) => { const out = []; for (let r = r0; r <= r1; r += step) for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI; out.push([Math.cos(a) * r, Math.sin(a) * r * 0.8]); } return out; };
  const near = ringsTo(4, Math.max(sw * 1.3, 26), 4, 16), far = ringsTo(Math.max(sw * 1.3, 26) + 4, isMax ? Math.max(sw * 7, 260) : Math.max(sw * 4, 90), 5, 24);
  const find = (boxFn, tx, ty, offs) => { for (const [dx, dy] of offs) { const b = boxFn(tx + dx, ty + dy); if (free(b)) return { ax: tx + dx, ay: ty + dy, box: b }; } return null; };
  // sprite footprint (+ optional label underneath)
  const boxOf = (kind, ax, ay, label, font, fs) => { const bb = BBOX[kind] || [0, 10, 40, 62]; const left = ax - 20 * s, top = ay - 49 * s;
    let b = { x0: left + (bb[0] + 3) * s, x1: left + (bb[2] - 3) * s, y0: top + bb[1] * s, y1: top + (bb[3] - 1) * s };
    if (label) { const lw = measure(label, font) + 8; b = { x0: Math.min(b.x0, ax - lw / 2), x1: Math.max(b.x1, ax + lw / 2), y0: b.y0, y1: top + 62 * s + fs + 3 }; }
    return b; };
  // home first
  const [hx, hy] = R.home; const hb = boxOf('home', hx * z, hy * z, null); hb.y0 -= 20;
  put({ home: true, ax: hx * z, ay: hy * z, tx: hx * z, ty: hy * z, box: hb, members: [] });
  const ctFs = Math.max(11, Math.min(15, Math.round(9 + z * 1.5))), ctFont = `600 ${ctFs}px "Pixelify Sans", sans-serif`;
  const placeCity = c => { const kind = c.tier === 1 ? 'metro' : 'town', tx = c.x * z, ty = c.y * z;
    const spot = find((ax, ay) => boxOf(kind, ax, ay, c.n, ctFont, ctFs), tx, ty, [[0, 0]].concat(near.slice(0, c.tier === 1 ? 80 : 32)));
    if (spot) { put({ city: c, kind, tx, ty, ...spot, members: [] }); cities.push({ n: c.n, kind, ax: spot.ax, ay: spot.ay, x: spot.ax, y: spot.ay + 13 * s, fs: ctFs }); return; }
    const w = measure(c.n, ctFont) + 6, b = { x0: tx - w / 2, x1: tx + w / 2, y0: ty - ctFs - 2, y1: ty + 2 }; // label only
    if (free(b, 3)) { obst(b); cities.push({ n: c.n, kind: null, x: tx, y: ty - ctFs, fs: ctFs }); } };
  const placePlant = p => { const tx = p.x * z, ty = p.y * z, label = showNames ? shortName(p.name) + ' +99' : null, kind = FUELS[p.fuel].sp;
    const fn = (ax, ay) => boxOf(kind, ax, ay, label, tagFont, tagFs), isTop = R.topIds.has(p.i);
    let spot = find(fn, tx, ty, [[0, 0]].concat(near));
    // only cluster with plants on the same side of the region line, so gray and colored never mix
    let nq = null, nd = 1e9; for (const q of placed) { if (!q.p || cat(q.p) !== cat(p) || fm(q.p) !== fm(p)) continue; const d = Math.hypot(q.tx - tx, q.ty - ty); if (d < nd) { nd = d; nq = q; } }
    const close = nq && nd < Math.max(sw * 2.4, 40);
    if (!spot && (isMax || (isTop && !close))) spot = find(fn, tx, ty, far); // at max zoom (and for top sources) look farther instead of merging
    if (spot) { put({ p, tx, ty, ...spot, members: [] }); return; }
    if (nq && (isTop || isMax || close)) nq.members.push(p); };
  const tiers = T.cities.filter(c => z >= 1.5 || c.tier === 1);
  tiers.filter(c => c.tier === 1).forEach(placeCity);
  // state names
  T.stateLabels.forEach(l => { const n = full ? l.n : l.a, x = l.x * z, y = l.y * z, w = measure(n, `700 ${stFs}px "Pixelify Sans", sans-serif`) + n.length * 2 + 6;
    const b = { x0: x - w / 2, x1: x + w / 2, y0: y - stFs / 2 - 2, y1: y + stFs / 2 + 2 }; if (hit(b, hb, 8) || gO.any(b, 4, o => hit(b, o, 4)) || gP.any(b, 4, q => q.city && hit(b, q.box, 4))) return; obst(b); states.push({ n, x, y, fs: stFs }); });
  const cands = R.regCand.concat(S.scope !== 'r' ? R.impCand : [], S.scope === 'a' ? R.othCand : []); // biggest 12 of your region come first
  (S.filter ? cands.filter(fm).concat(cands.filter(p => !fm(p))) : cands).forEach(placePlant);
  tiers.filter(c => c.tier !== 1).forEach(placeCity);
  const out = { z, s, isMax, showNames, tagFs, states, cities, placed, hidden: new Map() };
  placed.forEach(q => q.members.forEach(m => out.hidden.set(m.i, q)));
  return (S.layouts[key] = out);
}
function shortName(n) { let s = n.replace(/\([^)]*\)/g, ' ').replace(/\b(Generating|Generation|Electric|Energy|Power|Plant|Station|Facility|Center|Project|Solar Farm|Solar Project|Wind Farm|LLC|Inc\.?|Company|Co\.?|Partners|Units?|Cogeneration|Hydroelectric|Hydro Plant|Steam)\b/gi, '').replace(/\s{2,}/g, ' ').replace(/[\s,\-–]+$/, '').trim();
  if (s.length < 3) s = n.replace(/\([^)]*\)/g, '').trim(); if (s.length > 16) s = s.slice(0, 15).trim() + '…'; return s; }

// ---------- render map ----------
const box = $('#box'), scene = $('#scene'), ov = $('#ov');
function sizeTerrain(z, rv) {
  const t = $('#terrain'), sm = $('#small'), tw = $('#tw'); t.style.width = W * z + 'px'; t.style.height = H * z + 'px';
  sm.hidden = !rv; tw.hidden = rv;
  if (rv) { sm.style.width = W * z + 'px'; sm.style.height = MH * z + 'px'; sm.style.imageRendering = z * S.world.K / S.world.small.K >= 1 ? 'pixelated' : 'auto'; return; }
  if (S.tz === z) return; S.tz = z; const T = S.world.tile;
  S.tiles.forEach(t => t.imgs.forEach(im => { im.style.left = t.c * T * z + 'px'; im.style.top = t.r * T * z + 'px'; im.style.width = t.w * z + 'px'; im.style.height = t.h * z + 'px'; }));
}
function render() {
  if (!S.region) return; if (atFit()) S.rmode = true;
  if (S.rmode && !atFit() && S.zoom >= S.lv[S.lv.length - 1] && !T.on) { S.rmode = false; S.selRegion = null; toast('Zoomed all the way in, so showing power plants again'); }
  const z = S.zoom, rv = isRV(), R = S.region;
  const sw = Math.round(W * z), sh = Math.round(H * z);
  scene.style.width = sw + 'px'; scene.style.height = sh + 'px';
  sizeTerrain(z, atFit()); box.classList.toggle('rv', rv); $('#scope').hidden = rv; $('#rlegend').hidden = !rv;
  $('#zread').textContent = atFit() ? (S.wname === 'L48' ? 'US' : S.wname) : z + '×';
  const rb = $('#rvBtn'); if (rv && !rb.classList.contains('on')) { rb.classList.remove('pulse'); void rb.offsetWidth; rb.classList.add('pulse'); } rb.classList.toggle('on', rv); rb.setAttribute('aria-pressed', rv); rb.title = rv ? 'Regions mode is on: tap to see power plants again' : 'Regions mode: shade the map by grid region';
  if (rv) return renderRegions(z, sw, sh);
  const L = layout(z), s = L.s;
  // labels
  const lb = $('#lbls'); lb.replaceChildren(...L.states.map(t => el('span', { class: 'lbl', text: t.n, style: `left:${t.x}px;top:${t.y}px;font-size:${t.fs}px` })),
    ...L.cities.map(t => el('span', { class: 'lbl city' + (t.kind ? ' under' : ''), text: t.n, style: `left:${t.x}px;top:${t.y}px;font-size:${t.fs}px` })));
  // overlay: flow lines + leaders + true-location dots
  ov.setAttribute('width', sw); ov.setAttribute('height', sh); ov.setAttribute('viewBox', `0 0 ${sw} ${sh}`);
  const ns = 'http://www.w3.org/2000/svg', mk = (t, a) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const kids = []; const [hx, hy] = R.home;
  if (R.R && R.R.geo) { S.outline = S.outline || {}; if (!S.outline[z]) { const pr = S.proj; let d = '';
      for (const poly of R.R.geo) for (const ring of poly) { const pts = ring.map(([lo, la]) => pr.fwd(lo, la)); let xs = 1e9, xe = -1e9; pts.forEach(q => { xs = Math.min(xs, q[0]); xe = Math.max(xe, q[0]); });
        if (xe < -50 || xs > W + 50) continue; d += 'M' + pts.map(q => (q[0] * z).toFixed(1) + ' ' + (q[1] * z).toFixed(1)).join('L') + 'Z'; }
      S.outline[z] = d; }
    if (S.outline[z]) { kids.push(mk('path', { d: S.outline[z], fill: 'none', stroke: '#14130f', 'stroke-width': 5, 'stroke-linejoin': 'round', opacity: 0.35 }), mk('path', { d: S.outline[z], fill: 'none', stroke: '#ff6f59', 'stroke-width': 2.5, 'stroke-dasharray': '8 5', 'stroke-linejoin': 'round' })); } }
  if (S.lines) R.top.forEach(p => { const g = MIXGROUP[p.fuel]; if (!g) return; const dim = S.filter && S.filter !== g; const dash = Math.max(3, 3 * z);
    const rep = L.hidden.get(p.i) || L.placed.find(q => q.p && q.p.i === p.i);
    let ex, ey; if (rep) { ex = rep.ax; ey = rep.ay - 4 * s; } else { // off-map: clip to the map edge
      const x0 = hx * z, y0 = hy * z, x1 = p.x * z, y1 = p.y * z; let t = 1; const Wz = W * z, Hz = MH * z;
      if (x1 < 0) t = Math.min(t, (0 - x0) / (x1 - x0)); if (x1 > Wz) t = Math.min(t, (Wz - x0) / (x1 - x0)); if (y1 < 0) t = Math.min(t, (0 - y0) / (y1 - y0)); if (y1 > Hz) t = Math.min(t, (Hz - y0) / (y1 - y0));
      ex = x0 + (x1 - x0) * t; ey = y0 + (y1 - y0) * t; }
    kids.push(mk('path', { d: `M${ex} ${ey} L${hx * z} ${hy * z}`, class: 'flow', stroke: LINE_COLOR[g], 'stroke-width': Math.max(1.5, Math.min(5, 1 + p.share * 40)) * Math.max(1, z / 2), 'stroke-dasharray': `${dash} ${dash * 0.7}`, style: `--dash:${dash * 1.7}px`, opacity: dim ? 0.12 : 0.9 }));
    if (!rep) { const a = Math.atan2(ey - hy * z, ex - hx * z), r = 7; kids.push(mk('path', { d: `M${ex} ${ey} L${ex - r * Math.cos(a - 0.5)} ${ey - r * Math.sin(a - 0.5)} M${ex} ${ey} L${ex - r * Math.cos(a + 0.5)} ${ey - r * Math.sin(a + 0.5)}`, stroke: LINE_COLOR[g], 'stroke-width': 3, fill: 'none', opacity: dim ? 0.12 : 0.9 })); } });
  L.placed.forEach(q => { if (q.home || q.city) return; if (Math.abs(q.ax - q.tx) + Math.abs(q.ay - q.ty) > 4 * z) kids.push(mk('path', { d: `M${q.ax} ${q.ay + 2 * s} L${q.tx} ${q.ty}`, stroke: '#14130f', 'stroke-width': 1.5, 'stroke-dasharray': '2 2', fill: 'none' }));
    [q.p].concat(q.members).forEach(m => { const d = Math.max(2, z * 1.5); kids.push(mk('rect', { x: m.x * z - d / 2, y: m.y * z - d / 2, width: d, height: d, fill: '#ffd23f', stroke: '#14130f', 'stroke-width': 0.8 })); }); });
  ov.replaceChildren(...kids);
  // sprites (back to front)
  const selRep = S.sel != null ? (L.hidden.get(S.sel) || L.placed.find(q => q.p && q.p.i === S.sel)) : null;
  const sp = [], tags = [];
  L.placed.slice().sort((a, b) => a.ay - b.ay).forEach(q => {
    if (q.city) { const w = 40 * s, h = 62 * s; sp.push(el('div', { class: 'citysp', style: `left:${q.ax - 20 * s}px;top:${q.ay - 49 * s}px`, title: q.city.n }, [el('img', { src: S.anim ? `sprites/${q.kind}.gif` : `sprites/still/${q.kind}.png`, width: w, height: h, alt: '', draggable: 'false', style: `width:${w}px;height:${h}px` })])); return; }
    const kind = q.home ? 'home' : FUELS[q.p.fuel].sp, w = 40 * s, h = 62 * s;
    const grp = q.home ? [] : [q.p].concat(q.members);
    const dim = S.filter && !q.home && !grp.some(m => MIXGROUP[m.fuel] === S.filter);
    const c = q.home ? 'in' : cat(q.p), out = c === 'out', imp = c === 'imp';
    const name = q.home ? 'Your home' : q.p.name + (q.members.length ? ` and ${q.members.length} more` : '') + (imp ? ` (in the ${RSHORT[q.p.rg] || q.p.rg} region, which sends power to yours)` : out ? ' (outside your grid region, not part of your mix)' : '');
    const b = el('button', { 'data-g': q.home ? '' : MIXGROUP[q.p.fuel] || q.p.fuel, class: 'plant' + (dim ? ' dim' : '') + (out ? ' out' : '') + (imp ? ' imp' : '') + (selRep === q ? ' sel' : ''), style: `left:${q.ax - 20 * s}px;top:${q.ay - 49 * s}px`, 'aria-label': name, title: name },
      [el('img', { src: S.anim ? `sprites/${kind}.gif` : `sprites/still/${kind}.png`, width: w, height: h, alt: '', draggable: 'false', style: `width:${w}px;height:${h}px` })]);
    if (!q.home) b.addEventListener('click', () => select(q.p.i)); else b.addEventListener('click', () => select(null));
    sp.push(b);
    if (q.home) tags.push(el('span', { class: 'you', text: 'YOU', style: `left:${q.ax}px;top:${q.ay - 21 * s}px;font-size:${phone() ? 11 : 13}px` }));
    else if (L.showNames && S.names) tags.push(el('span', { class: 'tag' + (dim ? ' dim' : '') + (out ? ' out' : '') + (imp ? ' imp' : ''), text: shortName(q.p.name) + (q.members.length ? ' +' + q.members.length : ''), style: `left:${q.ax}px;top:${q.ay + 13 * s}px;font-size:${L.tagFs}px` }));
    else if (q.members.length && c === 'in') tags.push(el('span', { class: 'badge', text: '+' + q.members.length, style: `left:${q.ax + 8 * s}px;top:${q.ay - 30 * s}px;font-size:${phone() ? 13 : 15}px` }));
  });
  $('#sprites').replaceChildren(...sp); $('#tags').replaceChildren(...tags);
  // chips
  const fc = $('#filterChip'); if (S.filter) { fc.hidden = false; fc.textContent = 'Showing ' + GROUPS[S.filter].l.toLowerCase() + ' ✕'; $('#hint').hidden = true; } else { fc.hidden = true; $('#hint').hidden = false; $('#hint').textContent = !R.R ? 'Pinch to zoom · tap a plant' : S.scope === 'a' ? 'Gray plants are outside your grid region' : S.scope === 'i' && R.impFrom.length ? 'Blue-tagged plants: regions you import from' : 'Dashed line: your grid region · Regions shows them all'; $('#hint').classList.toggle('imp', S.scope === 'i' && !!R.R && R.impFrom.length > 0); }
  document.querySelectorAll('.mixrow').forEach(r => r.classList.toggle('on', r.dataset.g === S.filter));
}
// ---------- region view (fully zoomed out) ----------
function regionList() {
  if (S.rlist) return S.rlist; const pr = S.proj;
  S.rlist = Object.entries(REGIONS).filter(([, R]) => R.geo && R.lab).map(([code, R]) => { const lab = pr.fwd(R.lab[0], R.lab[1]); let d = '', x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    if (lab[0] < 0 || lab[1] < 0 || lab[0] > W || lab[1] > MH) return null;
    for (const poly of R.geo) for (const ring of poly) d += 'M' + ring.map(([lo, la]) => { const [x, y] = pr.fwd(lo, la); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; return x.toFixed(1) + ' ' + y.toFixed(1); }).join('L') + 'Z';
    return { code, R, d, lab, top: topGroup(R), bb: [x0, y0, x1, y1] }; }).filter(Boolean);
  return S.rlist; }
function renderRegions(z, sw, sh) {
  const ns = 'http://www.w3.org/2000/svg', mk = (t, a) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const list = regionList(), g = mk('g', { transform: `scale(${z})` }), mine = list.find(r => r.code === S.rcode);
  list.forEach(r => { const p = mk('path', { d: r.d, class: 'rg' + (r.code === S.selRegion ? ' sel' : ''), fill: GROUPS[r.top].c, 'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke' });
    const tt = mk('title', {}); tt.textContent = (RSHORT[r.code] || r.R.name) + ': tap for its mix'; p.append(tt); p.addEventListener('click', () => selectRegion(r.code)); g.append(p); });
  if (mine) g.append(mk('path', { d: mine.d, fill: 'none', stroke: '#14130f', 'stroke-width': 5, opacity: 0.4, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }),
    mk('path', { d: mine.d, fill: 'none', stroke: '#ff6f59', 'stroke-width': 2.5, 'stroke-dasharray': '7 4', 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }));
  // arrows: where the focused region's imports come from (width ~ share)
  const focus = list.find(r => r.code === (S.selRegion || S.rcode)), F = focus && (FLOWS.regions || {})[focus.code], arr = mk('g', { class: 'imparr' });
  if (F && F.from) F.from.filter(([, v]) => v >= IMP_MIN).forEach(([c, v]) => {
    const src = list.find(r => r.code === c); const [tx, ty] = focus.lab.map(q => q * z);
    let [sx, sy] = src ? src.lab.map(q => q * z) : [tx + (c === 'MEX' ? 0 : 0), ty - 70]; if (!src && c === 'MEX') sy = ty + 70;
    const dx = tx - sx, dy = ty - sy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, mx = (sx + tx) / 2 - uy * L * 0.18, my = (sy + ty) / 2 + ux * L * 0.18;
    const ex = tx - ux * 14, ey = ty - uy * 14, w = Math.max(2, Math.min(9, 2 + v * 60)), a = Math.atan2(ey - my, ex - mx);
    arr.append(mk('path', { d: `M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}`, fill: 'none', stroke: '#14130f', 'stroke-width': w + 3, 'stroke-linecap': 'round', opacity: 0.55 }),
      mk('path', { d: `M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}`, fill: 'none', stroke: '#7fd6ff', 'stroke-width': w, 'stroke-linecap': 'round', class: 'iflow' }),
      mk('path', { d: `M${ex + Math.cos(a) * 6} ${ey + Math.sin(a) * 6} L${ex - Math.cos(a - 0.6) * 12} ${ey - Math.sin(a - 0.6) * 12} L${ex - Math.cos(a + 0.6) * 12} ${ey - Math.sin(a + 0.6) * 12}Z`, fill: '#7fd6ff', stroke: '#14130f', 'stroke-width': 1 }));
    const t = mk('text', { x: mx, y: my, class: 'ipct', 'text-anchor': 'middle', 'dominant-baseline': 'middle' }); t.textContent = pct(v); arr.append(t); });
  ov.setAttribute('width', sw); ov.setAttribute('height', sh); ov.setAttribute('viewBox', `0 0 ${sw} ${sh}`); ov.replaceChildren(g, arr);
  // labels: name + a tiny mix bar where it fits, bar only where it doesn't, nothing if even that would overlap
  const fs = phone() ? 11 : 13, font = `600 ${fs}px "Pixelify Sans", sans-serif`, labs = [];
  const used = [{ x0: S.home[0] * z - 14, x1: S.home[0] * z + 14, y0: S.home[1] * z - 40, y1: S.home[1] * z + 6 }]; // keep the YOU marker clear
  const order = list.slice().sort((a, b) => (b.code === S.rcode) - (a.code === S.rcode) || (b.code === S.selRegion) - (a.code === S.selRegion) || b.R.twh - a.R.twh);
  const tight = W * z < 600; // a whole-country map this small only has room to name your region (and the one you picked)
  order.forEach(r => { const name = RSHORT[r.code] || r.R.name, named = !tight || r.code === S.rcode || r.code === S.selRegion;
    const tries = (named ? [{ name, w: Math.max(measure(name, font), 44) + 12, h: fs + 15 }] : []).concat([{ name: null, w: 52, h: 12 }]);
    const offs = [[0, 0], [0, 22], [0, -22], [34, 0], [-34, 0], [0, 40]];
    for (const t of tries) { let b = null, x = 0, y = 0;
      for (const [dx, dy] of offs) { x = r.lab[0] * z + dx; y = r.lab[1] * z + dy; const c = { x0: x - t.w / 2, x1: x + t.w / 2, y0: y - t.h / 2, y1: y + t.h / 2 };
        if (c.x0 >= 0 && c.x1 <= sw && c.y0 >= 0 && c.y1 <= MH * z && !used.some(u => hit(c, u, 3))) { b = c; break; } }
      if (!b) continue; used.push(b);
      const m = groupMix(r.R), segs = Object.entries(m).filter(([, v]) => v >= 0.01).sort((a, c) => c[1] - a[1]);
      labs.push(el('button', { class: 'rlbl' + (r.code === S.rcode ? ' you' : '') + (r.code === S.selRegion ? ' sel' : '') + (t.name ? '' : ' bare'), style: `left:${x}px;top:${y}px`, title: name, 'aria-label': name + ' grid region', onclick: () => selectRegion(r.code) },
        [t.name ? el('span', { text: name, style: `font-size:${fs}px` }) : '', el('span', { class: 'mb' }, segs.map(([k, v]) => el('i', { style: `width:${v * 100}%;background:${GROUPS[k].c}` })))]));
      break; } });
  $('#lbls').replaceChildren();
  const s = 0.5, [hx, hy] = S.home, w = 40 * s, h = 62 * s;
  $('#sprites').replaceChildren(el('div', { class: 'citysp', style: `left:${hx * z - 20 * s}px;top:${hy * z - 49 * s}px` }, [el('img', { src: S.anim ? 'sprites/home.gif' : 'sprites/still/home.png', width: w, height: h, alt: '', style: `width:${w}px;height:${h}px` })]));
  $('#tags').replaceChildren(...labs, el('span', { class: 'you', text: 'YOU', style: `left:${hx * z}px;top:${hy * z - 21 * s - 4}px;font-size:${phone() ? 11 : 13}px` }));
  const used2 = new Set(list.map(r => r.top));
  $('#rlegend').replaceChildren(el('b', { text: 'Biggest source in each region' }), ...Object.entries(GROUPS).filter(([k]) => used2.has(k)).map(([k, G]) => el('span', {}, [el('i', { style: `background:${G.c}` }), document.createTextNode(G.l)])));
  $('#filterChip').hidden = true; $('#hint').hidden = false; $('#hint').classList.remove('imp'); $('#hint').textContent = phone() ? 'Tap a region for its mix' : 'Tap a region for its mix · tap Regions again for plants';
}
function selectRegion(code) { S.selRegion = code; S.sel = null; render(); renderQuery(); if (phone()) openSheet('pQuery'); }
function zoomToRegion(code) {
  const r = regionList().find(x => x.code === code); if (!r) return; S.rmode = false;
  if (code !== S.rcode && S.scope !== 'a' && !(S.scope === 'i' && S.region.impSet.has(code))) { setScope('a'); toast('Showing all plants. Gray ones are outside your grid region.'); } const [x0, y0, x1, y1] = r.bb, bw = box.clientWidth * 0.92, bh = box.clientHeight * 0.92;
  const plantLv = S.lv.filter(l => !S.rvl.includes(l)), fits = plantLv.filter(l => (x1 - x0) * l <= bw && (y1 - y0) * l <= bh); const t = fits.length ? fits[fits.length - 1] : plantLv[0];
  S.zoom = t; render(); renderQuery(); centerOn((x0 + x1) / 2, (y0 + y1) / 2); if (phone()) closeSheets(); }
$('#filterChip').addEventListener('click', () => { S.filter = null; render(); });

// ---------- mix panel ----------
// the split of the power used in your region: local fuels, plus (optionally) power imported from neighbors as its own rows
const IMP_SHADES = ['#3d6fb5', '#5b8fd6', '#2a4f86', '#7ea7df', '#1f3d69'];
const impBg = k => `repeating-linear-gradient(135deg, ${IMP_SHADES[k % IMP_SHADES.length]} 0 5px, #d9e6f7 5px 7px)`;
const pctTxt = v => (v > 0 && v < 0.01 ? '<1' : Math.round(v * 100)) + '%';
function mixSplit() {
  const R = S.region, F = R.FL, useImp = S.withImp && F && !F.island && F.imp >= 0.005, L = useImp ? 1 - F.imp : 1;
  const fuels = Object.entries(R.mix).filter(([, v]) => v * L >= 0.005).map(([g, v]) => ({ g, v: v * L }));
  const imps = useImp ? F.from.filter(([, v]) => v >= 0.005).map(([c, v], k) => ({ imp: c, v, k })) : [];
  const small = useImp ? F.from.filter(([, v]) => v < 0.005).reduce((a, [, v]) => a + v, 0) : 0;
  if (small >= 0.002) imps.push({ imp: 'OTHER', v: small, k: imps.length });
  return { useImp, L, F, fuels, imps, rows: fuels.concat(imps).sort((a, b) => b.v - a.v) }; }
const impName = c => c === 'OTHER' ? 'other regions' : (RSHORT[c] || (REGIONS[c] ? REGIONS[c].name : c));
function impRow(r) {
  const c = r.imp, RR = REGIONS[c], gm = RR ? Object.entries(groupMix(RR)).sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 0.1).slice(0, 2) : [];
  const sub = RR ? 'Mostly ' + gm.map(([g]) => ({ gas: 'natural gas', other: 'other' }[g] || GROUPS[g].l.toLowerCase())).join(' and ') : c === 'OTHER' ? 'Small amounts from several regions' : 'Plants outside the US aren\'t on the map';
  return el(RR ? 'button' : 'div', { class: 'btn mixrow imprt' + (RR ? '' : ' flat'), onclick: RR ? () => zoomOutTo(c) : null, title: RR ? 'See this region' : '' }, [
    el('span', { class: 'ic' }, [el('img', { src: 'sprites/import.gif', alt: '' })]),
    el('span', { class: 'nm' }, [document.createTextNode('Imported from ' + impName(c)), el('span', { class: 'qty', text: sub }), el('span', { class: 'sunk meter' }, [el('i', { style: `width:${r.v * 100}%;background:${impBg(r.k)}` })])]),
    el('span', { class: 'num pct', text: pctTxt(r.v) })]); }
function buildMix() {
  const R = S.region, M = mixSplit();
  const seg = r => r.imp ? el('span', { style: `width:${r.v * 100}%;background:${impBg(r.k)}`, title: `Imported from ${impName(r.imp)} ${pctTxt(r.v)}` })
    : el('span', { style: `width:${r.v * 100}%;background:${GROUPS[r.g].c}`, title: `${GROUPS[r.g].l} ${pctTxt(r.v)}` });
  const bar = () => M.fuels.slice().sort((a, b) => b.v - a.v).concat(M.imps).map(seg);
  $('#mixBar').replaceChildren(...bar()); $('#stripBar').replaceChildren(...bar());
  // strip (phone): top three, with all imports counted as one
  const impTot = M.imps.reduce((a, r) => a + r.v, 0), st = M.fuels.map(r => [r.v, ({ gas: 'gas', other: 'other' }[r.g] || GROUPS[r.g].l.toLowerCase())]);
  if (impTot) st.push([impTot, 'imported']);
  $('#stripTxt').textContent = st.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, l]) => Math.round(v * 100) + '% ' + l).join(' · ');
  // imports option: only when this region actually trades power
  const F = R.FL, hasImp = F && !F.island && F.imp >= 0.005;
  $('#impChk').checked = S.withImp; $('#impChk').disabled = !hasImp;
  $('#impOpt').querySelector('.chk span').textContent = hasImp ? `Include imported power (${pctTxt(F.imp)})` : F && F.island ? 'No imported power: this grid is an island' : 'Almost no imported power in your region';
  $('#impBox').replaceChildren(...importsBlock(R.code, true, true));
  // power company + region
  const p = S.place, us = p.utils, pred = us.find(x => x.pred) || us[0];
  const who = S.util ? uName(S.util) : S.utilOther ? 'Not in EPA\'s list for this ZIP' : pred ? (S.utilUnsure ? 'Not sure (most common here: ' + uName(pred) + ')' : uName(pred)) : 'Unknown';
  const ub = [el('div', { class: 'urow' }, [el('span', { class: 'ulbl', text: 'Power company' }), el('b', { text: who })]),
    el('div', { class: 'urow' }, [el('span', { class: 'ulbl', text: 'Grid region' }), el('b', { text: R.R ? `${R.R.name} (${R.code})` : 'Unknown' })])];
  if (us.length) ub.push(el('button', { class: 'btn', text: us.length > 1 ? 'Change power company' : 'Not your company?', onclick: openPicker }));
  $('#utilBox').replaceChildren(...ub);
  buildCost();
  // counts in the region
  const cnt = {}, cap = {}; let nAll = 0, nStore = 0;
  R.inRegion.forEach(r => { const g = MIXGROUP[r.fuel]; cnt[g] = (cnt[g] || 0) + 1; cap[g] = (cap[g] || 0) + r.mw; nAll++; });
  S.near.forEach(r => { if (r.inRegion && r.fuel === 'storage') nStore++; });
  const gw = mw => mw >= 1000 ? (mw / 1000).toFixed(mw >= 10000 ? 0 : 1) + ' GW' : fmt(mw) + ' MW';
  $('#mixTotal').replaceChildren(el('span', { class: 'num big', text: fmt(nAll) }), el('span', { text: ` power plants in your grid region · ${gw(Object.values(cap).reduce((a, b) => a + b, 0))} of capacity` + (nStore ? ` (plus ${nStore} battery sites)` : '') }));
  $('#stripCount').textContent = fmt(nAll) + ' plants';
  $('#mixRows').replaceChildren(...M.rows.map(r => { if (r.imp) return impRow(r); const g = r.g, v = r.v, G = GROUPS[g];
    return el('button', { class: 'btn mixrow', 'data-g': g, onclick: () => { S.filter = S.filter === g ? null : g; render(); if (phone()) closeSheets(); } }, [
      el('span', { class: 'ic' }, [el('img', { src: `sprites/${G.sp}.gif`, alt: '' })]),
      el('span', { class: 'nm' }, [document.createTextNode(G.l), el('span', { class: 'qty', text: `${fmt(cnt[g] || 0)} plant${cnt[g] === 1 ? '' : 's'} · ${gw(cap[g] || 0)}` }), el('span', { class: 'sunk meter' }, [el('i', { style: `width:${v * 100}%;background:${G.c}` })])]),
      el('span', { class: 'num pct', text: pctTxt(v) })]); }));
  $('#mixHow').textContent = M.useImp ? `Shares of all the power used in your grid region in 2023. Power made inside it (${pctTxt(M.L)}) is split by fuel; the rest came in over power lines from neighboring regions. Tap a fuel to show only those plants, or an import to see that region.`
    : `Shares of the power made inside your grid region in 2023${F && !F.island && F.imp >= 0.005 ? ' (imports left out)' : ''}. Tap a fuel to show only those plants.`;
  // biggest suppliers of this ZIP's power, local or imported, ranked by share of what you use
  const sup = R.top.concat(S.near.filter(r => r.imp)).map(q => [q, zipShare(q).v]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $('#topList').replaceChildren(...sup.map(([q, v]) => el('button', { class: 'btn toprow' + (q.imp ? ' imp' : ''), onclick: () => { select(q.i, true); } }, [
    el('span', { text: shortName(q.name) + ' · ' + FUELS[q.fuel].l.toLowerCase() + (q.imp ? ' · imported from ' + (RSHORT[q.rg] || q.rg) : '') }), el('span', { class: 'num', text: sharePct(v) })])));
  $('#mixNote').textContent = R.R ? `Fuel mix: EPA eGRID2023, all electricity generated inside the ${R.R.name} region in 2023 (${fmt(R.R.twh)} TWh). ${S.withImp && R.FL && !R.FL.island && R.FL.imp >= 0.005 ? 'Imports: our estimate from EIA-930 2023 data.' : 'Power traded with neighboring regions isn\'t counted.'} The map draws the ${fmt(R.regCand.length)} biggest of your region's ${fmt(R.allReg.length)} sites (smaller ones are left off or grouped as "+N")${S.scope === 'a' ? '; plants outside your region are gray' : ''}. Tap Regions (top) to compare every region.` : 'No grid region found for this ZIP.';
}
// ---------- what it costs ----------
function priceInfo() {
  const P = PRICES, p = S.place; if (!P) return null;
  const S0 = P.states[p.st] || null, US = P.states.US, us = p.utils, pred = us.find(x => x.pred) || us[0] || null;
  const u = S.utilOther ? null : (S.util || pred); let ur = null;
  if (u) { const id = P.alias[u.id] || u.id; ur = P.util[id + '|' + p.st]; if (ur == null) ur = null; }
  const yi = P.years.indexOf(P.utilYear), adj = S0 && S0.y[yi] ? S0.ttm / S0.y[yi] : 1;
  const uNow = ur != null ? ur * adj : null, kwh = S.kwh || (S0 ? S0.kwh : US.kwh);
  return { P, S0, US, u, ur, uNow, price: uNow != null ? uNow : S0 ? S0.ttm : US.ttm, kwh, st: p.st };
}
const money = v => '$' + Math.round(v).toLocaleString('en-US'), cents = v => v.toFixed(1) + '¢';
function buildCost() {
  const box = $('#tabCost'), I = priceInfo(); $('#stripPrice').textContent = '';
  if (!I) { box.replaceChildren(el('p', { class: 'sub', text: 'Price data didn\'t load.' })); return; }
  const { P, S0, US, u, ur, uNow, price, kwh, st } = I, stn = STNAME[st] || st, bill = price * kwh / 100;
  $('#stripPrice').textContent = '~' + money(bill) + '/mo';
  const kids = [];
  // headline: a typical monthly bill at your usage
  const who = uNow != null ? uName(u) : S0 ? `the ${stn} average` : 'the U.S. average';
  const slider = el('input', { type: 'range', min: 100, max: 3000, step: 10, value: kwh, 'aria-label': 'Your monthly electricity use in kilowatt-hours' });
  const kv = el('b', { class: 'num', text: fmt(kwh) + ' kWh' }), hb = el('span', { class: 'big3', text: money(bill) }), hs = el('span', { class: 'sub' });
  const setHs = k => { hs.textContent = `a month for ${fmt(k)} kWh at ${cents(price)} per kWh (${who})`; };
  setHs(kwh);
  slider.addEventListener('input', () => { const k = +slider.value; kv.textContent = fmt(k) + ' kWh'; hb.textContent = money(price * k / 100); setHs(k); cmpRows.forEach(r => r.upd(k)); $('#stripPrice').textContent = '~' + money(price * k / 100) + '/mo'; });
  slider.addEventListener('change', () => { S.kwh = +slider.value; store.set('vp-kwh', S.kwh); });
  const reset = el('button', { class: 'linkish', text: S0 ? `${stn} average (${fmt(S0.kwh)})` : 'average', onclick: () => { S.kwh = null; store.set('vp-kwh', ''); buildCost(); } });
  // say plainly when there's no company price and the state average stands in
  const fb = uNow != null ? null : S.utilOther ? `You chose "Mine isn't listed", so this uses the ${stn} average price.`
    : u ? `No price on file for ${uName(u)}${st === 'TX' ? ' (in most of Texas the wires company doesn\'t sell power; you pick a retail plan)' : ''}, so this uses the ${stn} average price.` : `No power company on file for this ZIP, so this uses the ${stn} average price.`;
  kids.push(el('div', { class: 'sunk costhero' }, [el('span', { class: 'sub', text: 'A typical month here costs about' }), hb, hs].concat(fb ? [el('span', { class: 'fbnote', text: '⚠ ' + fb })] : [])),
    el('div', { class: 'usage' }, [el('div', { class: 'lbl2' }, [el('span', { text: 'Your use per month' }), kv]), slider, el('div', { class: 'lbl2' }, [el('span', { class: 'fine', text: 'Reset to ' }), reset])]));
  // comparison
  const rows = []; if (uNow != null) rows.push([uName(u), uNow, `Your company · 2024 average ${cents(ur)}, updated for ${stn}'s change since`, '#ff6f59']);
  else if (u && !S.utilOther) rows.push([uName(u), null, 'Your company · no price on file, state average used', '#ff6f59']);
  if (S0) rows.push([stn, S0.ttm, 'State average · last 12 months', '#ffd23f']); rows.push(['United States', US.ttm, 'National average · last 12 months', '#9b9a94']);
  const mx = Math.max(...rows.map(r => r[1] || 0)) * 1.05, cmpRows = [];
  kids.push(el('h3', { text: 'Price per kWh, compared' }), el('div', { class: 'cmp' }, rows.flatMap(([n, v, sub, c]) => { const bm = el('small'); const row = { upd: k => { bm.textContent = money(v * k / 100) + '/mo'; } }; row.upd(kwh); cmpRows.push(row);
    if (v == null) { row.upd = () => {}; bm.textContent = ''; }
    return [el('div', { class: 'who' }, [el('span', { text: n, title: n }), el('span', { class: 'bar2' }, [el('i', { style: `width:${(v || 0) / mx * 100}%;background:${c}` })]), el('span', { class: 'fine', text: sub })]), el('b', {}, [document.createTextNode(v == null ? 'n/a' : cents(v)), bm])]; })));
  if (S0 && st !== 'PR') { const ranked = Object.entries(P.states).filter(([k]) => k !== 'US' && k !== 'PR').sort((a, b) => a[1].ttm - b[1].ttm), rk = ranked.findIndex(([k]) => k === st) + 1;
    const vsUS = (S0.ttm / US.ttm - 1) * 100;
    kids.push(el('p', { class: 'callout', text: `${stn} is the ${ordinal(rk)} cheapest of 50 states and D.C., ${Math.abs(vsUS) < 1 ? 'right at' : Math.round(Math.abs(vsUS)) + '% ' + (vsUS < 0 ? 'below' : 'above')} the national average.` })); }
  // history (inflation-adjusted by default)
  if (S0) kids.push(...costHistory(P, S0, US, stn));
  const notes = [`Average prices: what homes paid in total (energy, delivery and fixed charges) divided by the kWh they used, so your rate plan can differ. ${stn} and U.S.: EIA form 861M, ${P.ttm}.`];
  if (uNow != null) notes.push(`${uName(u)}: 2024 residential average from EIA form 861 (via NREL), scaled by ${stn}'s price change from 2024 to the last 12 months.`);
  if (CHOICE.has(st)) notes.push(`In ${stn} many homes buy power from a retail supplier instead of the utility, which can change the price.`);
  kids.push(el('p', { class: 'fine', text: notes.join(' ') }));
  box.replaceChildren(...kids);
}
const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function costHistory(P, S0, US, stn) {
  const real = S.real, yrs = P.years, adj = (v, i) => v == null ? null : real ? v * P.cpiTtm / P.cpi[i] : v;
  const s1 = S0.y.map(adj).concat([S0.ttm]), s2 = US.y.map(adj).concat([US.ttm]), n = s1.length;
  const W = 300, H = 150, L = 30, R = 8, T = 10, B = 22, vals = s1.concat(s2).filter(v => v != null), lo = Math.floor(Math.min(...vals) - 1), hi = Math.ceil(Math.max(...vals) + 1);
  const X = i => L + (i < n - 1 ? i : n - 0.4) * (W - L - R) / (n - 0.4), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const ns = 'http://www.w3.org/2000/svg', mk = (t, a, txt) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (txt != null) e.textContent = txt; return e; };
  const svg = mk('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${stn} and U.S. residential electricity price, ${yrs[0]} to the last 12 months` });
  const step = (hi - lo) > 12 ? 5 : (hi - lo) > 6 ? 2 : 1;
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) svg.append(mk('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#c9c6bd', 'stroke-width': 1 }), mk('text', { x: L - 4, y: Y(v) + 4, 'text-anchor': 'end', class: 'ax' }, v + '¢'));
  [0, 4, 8, 12].forEach(i => svg.append(mk('text', { x: X(i), y: H - 6, 'text-anchor': 'middle', class: 'ax' }, yrs[i])));
  svg.append(mk('text', { x: X(n - 1), y: H - 6, 'text-anchor': 'middle', class: 'ax' }, 'now'));
  const path = s => s.map((v, i) => v == null ? null : [X(i), Y(v)]).filter(Boolean).map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  svg.append(mk('path', { d: path(s2), fill: 'none', stroke: '#8a877e', 'stroke-width': 2, 'stroke-dasharray': '4 3' }), mk('path', { d: path(s1), fill: 'none', stroke: '#d9a400', 'stroke-width': 3 }));
  s1.forEach((v, i) => { if (v == null) return; const c = mk('rect', { x: X(i) - 2.5, y: Y(v) - 2.5, width: 5, height: 5, fill: '#ffd23f', stroke: '#14130f', 'stroke-width': 1 }); c.append(mk('title', {}, `${i < n - 1 ? yrs[i] : P.ttm}: ${stn} ${v.toFixed(1)}¢, U.S. ${s2[i].toFixed(1)}¢${real && i < n - 1 ? ' (2026 dollars)' : ''}`)); svg.append(c); });
  const f = s1.findIndex(v => v != null), ch = (s1[n - 1] / s1[f] - 1) * 100, chU = (s2[n - 1] / s2[f] - 1) * 100;
  const yoy = (S0.ttm / S0.prev - 1) * 100, inf = (P.cpiTtm / P.cpiPrev - 1) * 100, say = v => (v >= 0 ? 'up ' : 'down ') + Math.abs(v).toFixed(0) + '%';
  const tog = el('input', { type: 'checkbox' }); tog.checked = real; tog.addEventListener('change', () => { S.real = tog.checked; store.set('vp-real', S.real ? '1' : '0'); buildCost(); });
  return [el('h3', { text: real ? 'Price history, in today\'s dollars' : 'Price history, as paid at the time' }),
    el('div', { class: 'chart sunk' }, [svg, el('div', { class: 'key' }, [el('span', {}, [el('i', { style: 'background:#d9a400' }), document.createTextNode(stn)]), el('span', {}, [el('i', { style: 'background:#8a877e' }), document.createTextNode('U.S.')])])]),
    el('p', { class: 'sub', text: `Since ${yrs[f]}, ${stn}'s price is ${say(ch)}${real ? ' after inflation' : ''} (U.S. ${say(chU)}). Over the last 12 months it's ${say(yoy)} from the year before, while prices in general rose ${inf.toFixed(1)}%.` }),
    el('label', { class: 'tog' }, [tog, document.createTextNode('Adjust for inflation')]),
    el('p', { class: 'fine', text: real ? `Adjusted with the Consumer Price Index (BLS CPI-U) to the average price level of ${P.ttm} ("today's dollars"), so years compare fairly. Untick to see the prices people actually paid at the time.` : 'Showing prices as people paid them at the time (not adjusted for inflation). Tick the box to compare in today\'s dollars.' })];
}
// "made elsewhere": EIA-930-based estimate of a region's 2023 imports and exports (docs: tools/flows.py)
const pct = v => v < 0.01 ? '<1%' : Math.round(v * 100) + '%';
function importsBlock(code, mine, compact) {
  const F = (FLOWS.regions || {})[code]; if (!F) return [];
  if (F.island) return [el('b', { text: 'Made elsewhere: none' }), el('p', { class: 'fine', text: 'This grid is an island: no power lines connect it to other regions, so everything used here is made here.' })];
  const from = F.from.filter(([, v]) => v >= IMP_MIN), kids = [el('div', { class: 'imph' }, [el('b', { text: 'Made elsewhere' }), el('span', { class: 'num big2', text: F.imp < 0.005 ? '~0%' : '~' + pct(F.imp) })]),
    el('p', { class: 'sub', text: F.imp < 0.005 ? `Almost all the power used in ${mine ? 'your' : 'this'} region in 2023 was made inside it.` : compact ? `About ${pct(F.imp)} of the power used in your region in 2023 came in over power lines from neighboring regions. With "Include imported power" on, each source is its own "Imported from…" row, and the local fuels are scaled to the ${pct(1 - F.imp)} made inside your region. Turn it off to see only the power made inside your region (EPA's eGRID regional fuel mix).` : `About ${pct(F.imp)} of the power used in ${mine ? 'your' : 'this'} region in 2023 came in from neighboring regions:` })];
  // one row per source, each with a bar scaled to the whole import share; US regions open their details
  const tot = from.reduce((a, [, v]) => a + v, 0) || 1, foreign = from.filter(([c]) => !REGIONS[c]).map(([c]) => RSHORT[c] || c);
  if (from.length && !compact) kids.push(el('div', { class: 'col impl' }, from.map(([c, v]) => { const go = REGIONS[c] && mine;
    return el(go ? 'button' : 'div', { class: 'improw' + (go ? ' btn' : ' flat'), title: go ? 'See this region' : '', onclick: go ? () => { zoomOutTo(c); } : null }, [
      el('span', { class: 'inm', text: (RSHORT[c] || c) + (go ? ' ›' : '') }), el('span', { class: 'ibar sunk' }, [el('i', { style: `width:${Math.max(3, v / tot * 100)}%` })]), el('span', { class: 'num', text: pct(v) })]); })));
  if (foreign.length) kids.push(el('p', { class: 'fine', text: `${foreign.join(' and ')} ${foreign.length > 1 ? 'aren\'t' : 'isn\'t'} in EPA's plant data, so ${foreign.length > 1 ? 'their' : 'its'} power plants don't appear on the map. The share is from measured flows across the border.` }));
  if (F.exp >= 0.01) kids.push(el('p', { class: 'fine', text: `It also sent about ${pct(F.exp)} of what it made to ${F.to.slice(0, 2).map(([c]) => RSHORT[c] || c).join(' and ')}.` }));
  if (mine) kids.push(el('p', { class: 'fine', text: 'Estimate from EIA\'s 2023 hourly grid data (power flows between grid operators). Flows inside big markets like PJM and MISO aren\'t measured, so those splits are approximate. Imported power arrives as a blend of whatever the neighboring region makes, so it isn\'t split by fuel here; each import row lists that region\'s main fuels.' }));
  return kids; }
function zoomOutTo(code) { S.selRegion = code; S.sel = null; S.zoom = S.lv[0]; render(); renderQuery(); if (phone()) openSheet('pQuery'); }
function buildLegend() {
  const R = S.region, used = new Set(R.regCand.concat(S.scope !== 'r' ? R.impCand : [], S.scope === 'a' ? R.othCand : []).map(p => p.fuel));
  $('#legend').replaceChildren(...Object.entries(FUELS).filter(([k]) => used.has(k)).map(([k, f]) => el('span', {}, [el('img', { src: `sprites/${f.sp}.gif`, alt: '' }), document.createTextNode(f.l)])));
}

// ---------- selection / query ----------
function select(i, center) {
  if (i != null && S.scope === 'r' && PLANTS[i] && S.near && (S.near.find(r => r.i === i) || {}).imp) { S.sel = i; setScope('i'); }
  S.sel = i; S.selRegion = null; if (i != null && isRV()) { S.rmode = false; if (atFit()) S.zoom = defZoom(); } render(); renderQuery();
  if (i != null && phone()) openSheet('pQuery');
  if (i != null && center) { const p = PLANTS[i], [x, y] = S.proj.fwd(p.lon, p.lat); if (x > 0 && y > 0 && x < W && y < MH) centerOn(x, y); }
}
// other plants drawn under the same sprite: what they are, how big, and how much of your power each supplies
function spotList(p, rep, others, L) {
  const info = m => { const Z = zipShare(m); return { m, Z, F: FUELS[m.fuel] }; };
  const ranked = others.map(info).sort((a, b) => b.Z.v - a.Z.v || b.m.mw - a.m.mw);
  // every type shows up: the leading plant of each type first, then the rest
  const seen = new Set(), lead = ranked.filter(x => !seen.has(x.F.l) && seen.add(x.F.l)), list = lead.concat(ranked.filter(x => !lead.includes(x))).slice(0, Math.max(12, lead.length)).sort((a, b) => b.Z.v - a.Z.v || b.m.mw - a.m.mw);
  // type summary with sprites: "2 wind · 1 natural gas"
  const byType = {}; ranked.forEach(({ F }) => { byType[F.l] = byType[F.l] || { n: 0, sp: F.sp }; byType[F.l].n++; });
  const types = Object.entries(byType).sort((a, b) => b[1].n - a[1].n);
  const n = others.length, drawnAs = rep && rep.p && rep.p.i !== p.i ? rep.p : null;
  const head = el('div', { class: 'spothead' }, [
    el('b', { text: `${n} more plant${n > 1 ? 's' : ''} at this spot` }),
    el('div', { class: 'spottypes' }, types.map(([l, t]) => el('span', {}, [el('img', { src: `sprites/still/${t.sp}.png`, alt: '' }), document.createTextNode(`${t.n} ${l.toLowerCase()}`)]))),
    el('span', { class: 'fine', text: (drawnAs ? `On the map this spot is drawn as ${shortName(drawnAs.name)} (+${rep.members.length}). ` : '') + (L.isMax ? 'They sit at nearly the same location, so they share one picture.' : 'Zoom in to separate them, or tap one below.') })]);
  const rel = ({ Z }) => Z.how === 'storage' ? ['storage', 'Storage', 'stores power'] : Z.how === 'idle' ? ['', '0%', 'no 2023 output'] : Z.how === 'out' ? ['out', '0%', 'not your supply'] : [Z.how === 'imp' ? 'imp' : '', sharePct(Z.v), Z.how === 'imp' ? 'imported' : 'of your power'];
  const rows = list.map(x => { const [cls, big, small] = rel(x), { m, F } = x;
    return el('button', { class: 'btn spotrow ' + cls, onclick: () => select(m.i), title: m.name }, [
      el('span', { class: 'ic' }, [el('img', { src: `sprites/still/${F.sp}.png`, alt: '' })]),
      el('span', { class: 'nm' }, [el('span', { class: 'n', text: m.name.replace(/\s*\(\d+\)$/, '') }), el('span', { class: 'qty', text: `${F.l} · ${fmt(m.mw)} MW` })]),
      el('span', { class: 'rel' }, [el('b', { text: big }), el('small', { text: small })])]); });
  if (ranked.length > list.length) rows.push(el('p', { class: 'fine', text: `…and ${ranked.length - list.length} more small ones. Zoom in to see them.` }));
  return [el('div', { class: 'sunk spotbox' }, [head, el('div', { class: 'col spotlist' }, rows)])]; }
function renderQuery() {
  const qb = $('#qBody'), rv = isRV(); $('#qTitle').textContent = rv ? 'Region details' : 'Plant details';
  $('#qTitle').dataset.sub = rv ? (S.selRegion && REGIONS[S.selRegion] ? (RSHORT[S.selRegion] || REGIONS[S.selRegion].name) : '') : (S.sel != null && PLANTS[S.sel] ? shortName(PLANTS[S.sel].name) : '');
  if (rv) { if (S.selRegion) renderRegion(S.selRegion); else qb.replaceChildren(el('p', { class: 'sub', text: 'Tap a region on the map to see where its electricity comes from.' })); return; }
  if (S.sel == null) { qb.replaceChildren(el('p', { class: 'sub', text: 'Tap a building on the map to see what it is.' })); return; }
  const p = S.near.find(r => r.i === S.sel) || PLANTS[S.sel]; const F = FUELS[p.fuel];
  const L = layout(S.zoom), rep = L.hidden.get(p.i) || L.placed.find(q => q.p && q.p.i === p.i);
  const others = rep ? [rep.p].concat(rep.members).filter(m => m.i !== p.i) : [];
  const RG = REGIONS[p.rg], storage = p.fuel === 'storage';
  // every fact says something in words; no bare dashes
  const made = p.gwh > 0 ? fmt(p.gwh) + ' GWh' : p.gwh < 0 ? `Used ${fmt(-p.gwh)} GWh more than it sent out` : 'None reported';
  const facts = [['Capacity', fmt(p.mw) + ' MW'], ['Made in 2023', made], ['Distance', Math.round(p.d) + ' miles'], ['Online since', p.year || 'Not listed'], ['Operator', p.owner || 'Not listed'],
    ['Grid region', RG ? RG.name + (p.inRegion ? ' (yours)' : '') : 'Not assigned'],
    ['Share of its region\'s output', storage ? 'Not counted (storage)' : p.gwh > 0 && REGION_GEN[p.rg] && MIXGROUP[p.fuel] ? sharePct(p.gwh / REGION_GEN[p.rg]) : 'None (made no net power)']];
  const why = [];
  if (storage) why.push('Battery and storage sites charge from the grid and give the power back later, so their output isn\'t counted as supply.');
  else if (!(p.gwh > 0)) why.push(p.gwh < 0 ? 'Negative output: it drew more from the grid than it sent out in 2023 (common for pumped storage and plants that sat idle while still drawing power).' : 'EPA lists no electricity from this plant in 2023: it may have been idle, newly built, or not required to report.');
  if (!p.year) why.push('"Not listed" means EPA\'s data has no value for that field.'); else if (!p.owner) why.push('"Not listed" means EPA\'s data has no value for that field.');
  // headline: how much of this ZIP's power it supplies
  const Z = zipShare(p), zip = S.place.zip, RGn = RSHORT[p.rg] || (RG ? RG.name : p.rg);
  const supText = Z.how === 'in' ? `It made ${sharePct(Z.reg)} of your grid region's 2023 electricity, and about ${Math.round(Z.local * 100)}% of the power used in your region was made inside it. The region pools its power, so every home in it gets the same blend.`
    : Z.how === 'imp' ? `This plant is outside your grid region. Its power reaches you over the lines from ${RGn}, which supplied about ${sharePct(Z.f)} of the power your region used in 2023 (our estimate from EIA grid data). Imports mix into the regional pool, so your share is this plant's slice of what ${RGn} sends.`
    : Z.how === 'storage' ? 'Batteries store power and give it back later, so they don\'t add to anyone\'s supply.'
    : Z.how === 'idle' ? 'It made no net electricity in 2023.'
    : `It's in the ${RGn} region, which didn't send power to yours in 2023 (by our estimate), so it isn't part of your supply.`;
  // the arithmetic, so a tiny import number isn't a mystery
  const math = Z.how === 'imp' ? [[sharePct(Z.reg), `of ${RGn}'s output`], [sharePct(Z.f), `of your power comes from ${RGn}`]]
    : Z.how === 'in' ? [[sharePct(Z.reg), 'of your region\'s output'], [Math.round(Z.local * 100) + '%', 'of your power is made in your region']] : null;
  const supBox = el('div', { class: 'sunk supbox' + (Z.v ? '' : ' none') + (Z.how === 'imp' ? ' imp' : '') }, [
    el('span', { class: 'sub', text: (Z.how === 'imp' ? 'Imported · ' : '') + `Share of the power used in ZIP ${zip}` }),
    el('b', { class: 'big3', text: Z.v ? (Z.v >= 0.00001 ? '≈ ' : '') + sharePct(Z.v) : '0%' }),
    ...(math ? [el('div', { class: 'supmath num' }, [['', ...math[0]], ['×', ...math[1]], ['=', sharePct(Z.v), 'of the power used in your ZIP']].flatMap(([op, a, b]) => [el('i', { text: op }), el('span', {}, [el('b', { text: a }), ' ' + b])]))] : []),
    el('span', { class: 'fine', text: supText })]);
  const kids = [el('div', { class: 'qhead' }, [el('span', { class: 'sunk pic' }, [el('img', { src: `sprites/${F.sp}.gif`, alt: '' })]), el('div', {}, [el('h2', { text: p.name.replace(/\s*\(\d+\)$/, '') }), el('span', { class: 'type', text: F.l, style: `background:${F.c}` })])]),
    supBox, el('dl', { class: 'sunk facts num' }, facts.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: String(v) })]))].concat(why.length ? [el('p', { class: 'fine', text: why.join(' ') })] : []);
  const q = encodeURIComponent, nm = p.name.replace(/\s*\([^)]*\)/g, '').trim() || p.name;
  const links = [['Satellite view', `https://www.google.com/maps/@?api=1&map_action=map&center=${p.lat},${p.lon}&zoom=16&basemap=satellite`, 'See the site from above on Google Maps'],
    ['Google Maps', `https://www.google.com/maps/search/?api=1&query=${q(p.lat + ',' + p.lon)}`, 'Open the location in Google Maps for directions'],
    p.eia ? ['EIA plant data', `https://www.eia.gov/electricity/data/browser/#/plant/${p.eia}`, 'Official generation, fuel and emissions history from the US Energy Information Administration'] : null,
    ['Wikipedia', `https://en.wikipedia.org/w/index.php?search=${q(nm + ' ' + (FUELS[p.fuel].wk || 'power station') + (p.st ? ' ' + p.st : ''))}`, 'Look for an encyclopedia article about this plant'],
    ['Find website', `https://www.google.com/search?q=${q('"' + nm + '" ' + (p.owner || '') + ' ' + (p.st || '') + ' power plant')}`, 'Search the web for the plant or its operator']].filter(Boolean);
  kids.push(el('div', { class: 'links' }, links.map(([t, href, tip]) => el('a', { class: 'btn lk', href, target: '_blank', rel: 'noopener noreferrer', title: tip, text: t + ' ↗' }))));
  if (p.eia) kids.push(el('p', { class: 'fine', text: `EIA plant ID ${p.eia}. There's no national list of plant websites, so "Find website" runs a web search.` }));
  if (others.length) kids.push(...spotList(p, rep, others, L));
  qb.replaceChildren(...kids);
}
function renderRegion(code) {
  const R = REGIONS[code], m = groupMix(R), rows = Object.entries(m).filter(([, v]) => v >= 0.005).sort((a, b) => b[1] - a[1]);
  const pl = PLANTS.filter(p => p.rg === code && MIXGROUP[p.fuel]), cnt = {}, cap = {}; pl.forEach(p => { const g = MIXGROUP[p.fuel]; cnt[g] = (cnt[g] || 0) + 1; cap[g] = (cap[g] || 0) + p.mw; });
  const gw = mw => mw >= 1000 ? (mw / 1000).toFixed(mw >= 10000 ? 0 : 1) + ' GW' : fmt(mw) + ' MW', big = pl.slice().sort((a, b) => b.gwh - a.gwh).slice(0, 3);
  const mine = code === S.rcode;
  $('#qBody').replaceChildren(
    el('div', { class: 'qhead' }, [el('div', {}, [el('h2', { text: RSHORT[code] || R.name }), el('span', { class: 'type', text: mine ? 'Your grid region' : 'Grid region', style: `background:${mine ? '#ff6f59' : '#c9c6bd'}` })])]),
    el('div', { class: 'sunk mixbar' }, rows.map(([g, v]) => el('span', { style: `width:${v * 100}%;background:${GROUPS[g].c}`, title: `${GROUPS[g].l} ${Math.round(v * 100)}%` }))),
    el('div', { class: 'col' }, rows.map(([g, v]) => el('div', { class: 'rrow' }, [el('i', { style: `background:${GROUPS[g].c}` }), el('span', { text: GROUPS[g].l }), el('span', { class: 'qty', text: `${fmt(cnt[g] || 0)} plant${cnt[g] === 1 ? '' : 's'} · ${gw(cap[g] || 0)}` }), el('b', { class: 'num', text: (v < 0.01 ? '<1' : Math.round(v * 100)) + '%' })]))),
    el('dl', { class: 'sunk facts num' }, [['EPA name', `${R.name} (${code})`], ['Made in 2023', fmt(R.twh) + ' TWh'], ['Power plants', fmt(pl.length)], ['Capacity', gw(pl.reduce((a, p) => a + p.mw, 0))], ['Biggest plants', big.map(p => shortName(p.name)).join(', ')]].flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
    el('div', { class: 'sunk ubox' }, importsBlock(code, false)),
    el('button', { class: 'btn go', text: 'Zoom in on this region', onclick: () => zoomToRegion(code) }),
    el('p', { class: 'fine', text: 'Color on the map = the biggest source. Mix: EPA eGRID2023, electricity generated inside the region in 2023.' }));
}
// ---------- guided tour ----------
// walks a visitor from the whole country down to their house, their biggest supplier, the mix and the cost, then puts
// everything back the way it was. Offered every time a ZIP is entered, unless "Don't ask again" (or the About switch) turned
// that off; "Take the tour" in About and ?tour always work.
const wait = ms => new Promise(r => setTimeout(r, ms));
function maybeTour() {
  if (T.on || !S.region || $('#app').hidden) return;
  if (!$('#picker').hidden) { setTimeout(maybeTour, 500); return; }  // let them pick their power company first
  const forced = /[?&]tour\b/.test(location.search);
  if (forced) history.replaceState(null, '', location.pathname + location.hash);
  if (store.get('vp-tour-off') === '1' && !forced) return;
  startTour(true); }
// each step: what to do to the app (go), what to outline (target), what else must stay visible (also), and a line or two of text
function tourSteps() {
  const R = S.region, code = S.rcode, RR = REGIONS[code], F = R.FL, zip = S.place.zip, rn = RSHORT[code] || (RR ? RR.name : code);
  const hasImp = F && !F.island && F.imp >= 0.005, I = priceInfo();
  const fuelName = g => ({ gas: 'natural gas', other: 'other sources' }[g] || GROUPS[g].l.toLowerCase());
  const gm = RR ? Object.entries(groupMix(RR)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g, v]) => `${fuelName(g)} (${Math.round(v * 100)}%)`) : [];
  const sup = R.top.concat(S.near.filter(r => r.imp)).map(q => [q, zipShare(q)]).filter(([, z]) => z.v > 0).sort((a, b) => b[1].v - a[1].v);
  const top = sup[0], topImp = sup.find(([q]) => q.imp);
  const fromTxt = hasImp ? F.from.filter(([, v]) => v >= 0.01).slice(0, 3).map(([c, v]) => `${RSHORT[c] || c} (${pctTxt(v)})`).join(' and ') : '';
  // put a plant where it can be seen: on phones, just above the details sheet, below the tour card
  const showPlant = async q => { const [x, y] = S.proj.fwd(q.lon, q.lat); centerOn(x, y); await wait(40);
    if (!phone()) return; const sp = $('.plant.sel'); if (!sp) return; const r = sp.getBoundingClientRect(), sheetTop = $('#side').getBoundingClientRect().top;
    box.scrollTop += r.bottom - (sheetTop - 14); };
  const st = [];
  st.push({ title: 'Welcome to Voltopolis', welcome: true, text: `See where the power in ZIP ${zip} comes from and what it costs. Take a one-minute tour?`,
    extra: () => el('label', { class: 'chk tourask' }, [el('input', { type: 'checkbox', id: 'tourOff' }), el('span', { text: 'Don\'t ask again when I enter a ZIP' })]) });
  st.push({ title: 'The big picture', target: ['#rlegend'], also: ['#ov path.rg'],
    go: async () => { closeSheets(); S.sel = null; S.selRegion = null; S.filter = null; S.rmode = true; S.zoom = S.lv[0]; render(); renderQuery(); centerOn(W / 2, MH / 2); },
    text: 'The US grid is split into regions that share power, each colored by its biggest source. Tap a region to see its mix.' });
  st.push({ title: 'Your grid region', target: () => phone() ? ['#pQuery .qhead', '#pQuery .mixbar', '#pQuery .rrow'] : ['#pQuery .qhead', '#pQuery .mixbar', '#pQuery .rrow', '#pQuery .facts'], also: ['.rlbl.you'], scrollTop: '#pQuery',
    go: async () => { selectRegion(code); },
    text: `You're in ${rn}${gm.length ? `, mostly ${gm.join(' and ')}` : ''}. ${hasImp ? `About ${pctTxt(F.imp)} of its power is imported.` : F && F.island ? 'It\'s an island grid.' : 'It makes nearly all its own power.'}` });
  st.push({ title: 'Your home', target: ['.plant[aria-label="Your home"]', '.you'], pad: 10, also: ['#zin', '#zout'],
    go: async () => { closeSheets(); S.selRegion = null; S.rmode = false; S.scope = 'r'; S.zoom = defZoom(); render(); renderQuery(); centerOn(...S.region.home); },
    text: '"YOU" is your home. The buildings around it are real power plants in your region. Pinch, or use + and −, to zoom in and out.' });
  st.push({ title: 'Imported or not', target: ['#scope', '#hint'], also: ['.plant.imp'],
    go: async () => { setScope('i'); if (!phone() && S.lv.includes(1.5) && S.zoom > 1.5) { S.zoom = 1.5; render(); centerOn(...S.region.home); } },
    text: hasImp ? `Your region also imports power from ${fromTxt}. "+ Imports" shows those plants in blue.` : '"+ Imports" adds plants in regions that send you power, in blue. "All" adds the rest, grayed out.' });
  if (top) st.push({ title: 'Your biggest supplier', target: ['#pQuery .supbox'], also: ['.plant.sel'], scrollTop: '#pQuery',
    go: async () => { select(top[0].i); await wait(80); await showPlant(top[0]); },
    text: `${shortName(top[0].name)} supplies about ${sharePct(top[1].v)} of your power, more than any other plant. Tap any building for details.` });
  if (top) st.push({ title: 'Plant details', target: ['#pQuery .facts', '#pQuery .links'], scrollTo: '#pQuery .facts', tall: true,
    go: async () => { if (S.sel !== top[0].i) { select(top[0].i); await wait(80); await showPlant(top[0]); } },
    text: `Below that: size, 2023 output, distance, age and operator, then links to ${shortName(top[0].name)} on Google Maps, in EIA's records and more.` });
  if (topImp && topImp !== top) st.push({ title: 'An imported supplier', target: ['#pQuery .supbox'], also: ['.plant.sel'], scrollTop: '#pQuery',
    go: async () => { if (S.scope === 'r') setScope('i'); select(topImp[0].i); await wait(80); await showPlant(topImp[0]); },
    text: `${shortName(topImp[0].name)} is in ${RSHORT[topImp[0].rg] || topImp[0].rg}, outside your region, but sends you about ${sharePct(topImp[1].v)} through imports.` });
  st.push({ title: 'Your power mix', target: ['#utilBox', '#mixBar', '#impOpt'], also: ['#mixRows > :nth-child(-n+3)'], scrollTop: '#pMix',
    go: async () => { S.sel = null; render(); renderQuery(); if (phone()) openSheet('pMix'); setTab('mix'); },
    text: `Everything your region uses, by fuel${hasImp ? ' and import. Uncheck the box to see only local power' : ''}. Tap a fuel to show just those plants.` });
  if (I) st.push({ title: 'What it costs', target: ['#tabCost .costhero'], also: ['#tabCost .cmp'], scrollTop: '#pMix',
    go: async () => { if (phone()) openSheet('pMix'); setTab('cost'); },
    text: `About ${money(I.price * I.kwh / 100)} a month at ${cents(I.price)} per kWh, compared with ${STNAME[I.st] || I.st}, the US and past years.` });
  st.push({ title: 'You\'re all set', done: true,
    go: async () => { tourRestore(); },
    text: `Tap Regions for the big picture, a building for details, and "Your power" for mix and cost. Replay the tour from About${phone() ? ' (bottom of Your power)' : ''}.`,
    extra: () => el('button', { class: 'btn', text: 'Learn more about the sources', onclick: () => { endTour(false); openSources(); } }) });
  return st; }
function startTour(welcome) {
  if (T.on || !S.region) return;
  $('#about').hidden = true; $('#sources').hidden = true; $('#layers').hidden = true;
  T.on = true; T.saved = { scope: S.scope, withImp: S.withImp }; T.steps = tourSteps(); T.i = welcome ? 0 : 1; setMin(false);
  document.body.classList.add('touring'); $('#tour').hidden = false; document.addEventListener('keydown', tourKey); showStep(); requestAnimationFrame(tourFollow); }
// back to the normal screen: your settings, plants near home, and the "Where it comes from" tab
function tourRestore() {
  const sv = T.saved; if (!sv) return;
  S.sel = null; S.selRegion = null; S.filter = null; S.rmode = false; S.withImp = sv.withImp; S.zoom = defZoom();
  if (S.scope !== sv.scope) setScope(sv.scope); setTab('mix'); buildMix(); closeSheets(); render(); renderQuery(); centerOn(...S.region.home);
  const pan = $('#pMix'); if (pan) pan.scrollTop = 0; $('#side').scrollTop = 0; }
function endTour(restore) {
  if (!T.on) return; noteAsk(); T.on = false; $('#tour').hidden = true; document.body.classList.remove('touring', 'tourtall'); document.removeEventListener('keydown', tourKey);
  if (restore) tourRestore(); T.saved = null; }
function tourKey(e) { if (e.key === 'Escape') endTour(T.i > 0); else if (e.key === 'ArrowRight' && !T.busy) $('#tourNext').click(); else if (e.key === 'ArrowLeft' && !T.busy && T.i > 1) $('#tourBack').click(); }
function setMin(on) { T.min = on; $('#tourCard').classList.toggle('min', on); $('#tourMin').textContent = on ? 'Show' : 'Hide'; $('#tourMin').setAttribute('aria-expanded', !on); T.last = null; }
const sels = x => !x ? [] : typeof x === 'function' ? x() : x;
const rectsOf = list => { const rs = []; list.forEach(sel => document.querySelectorAll(sel).forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height && !e.closest('[hidden]') && r.bottom > 0 && r.top < innerHeight) rs.push(r); })); return rs; };
const clip = r => ({ l: Math.max(2, r.l), t: Math.max(2, r.t), r: Math.min(innerWidth - 2, r.r), b: Math.min(innerHeight - 2, r.b) });
function tourRects() {
  const st = T.steps[T.i]; if (!st || !st.target) return { u: null, also: [] };
  const rs = rectsOf(sels(st.target)), p = st.pad || 6;
  const u = rs.length ? clip({ l: Math.min(...rs.map(r => r.left)) - p, t: Math.min(...rs.map(r => r.top)) - p, r: Math.max(...rs.map(r => r.right)) + p, b: Math.max(...rs.map(r => r.bottom)) + p }) : null;
  let also = rectsOf(sels(st.also)).map(r => clip({ l: r.left - 3, t: r.top - 3, r: r.right + 3, b: r.bottom + 3 }));
  if (also.length > 12) { const a = also; also = [clip({ l: Math.min(...a.map(r => r.l)), t: Math.min(...a.map(r => r.t)), r: Math.max(...a.map(r => r.r)), b: Math.max(...a.map(r => r.b)) })]; }
  return { u, also }; }
const ovl = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
// put the card where it hides as little as possible of the outlined part (weighted most) and the things it's about
function placeTour(force) {
  const hl = $('#tourHL'), card = $('#tourCard'), { u, also } = tourRects();
  const key = [u].concat(also).map(r => r ? [r.l, r.t, r.r, r.b].map(Math.round).join() : '-').join('|') + T.min;
  if (!force && key === T.last) return; T.last = key;
  if (!u) { hl.className = 'none'; hl.removeAttribute('style'); }
  else { hl.className = ''; Object.assign(hl.style, { left: u.l + 'px', top: u.t + 'px', width: (u.r - u.l) + 'px', height: (u.b - u.t) + 'px' }); }
  // dim everything but the outlined part and its context (an SVG mask renders the same on every browser)
  const W0 = innerWidth, H0 = innerHeight, holes = (u ? [u] : []).concat(also), R = h => `x="${h.l}" y="${h.t}" width="${h.r - h.l}" height="${h.b - h.t}"`;
  $('#tourDim').setAttribute('viewBox', `0 0 ${W0} ${H0}`); $('#tourDim').dataset.also = JSON.stringify(also.map(h => [h.l, h.t, h.r, h.b].map(Math.round)));
  $('#tourDim').innerHTML = `<defs><mask id="tourMask"><rect width="${W0}" height="${H0}" fill="#fff"/>${holes.map(h => `<rect ${R(h)} fill="#000"/>`).join('')}</mask></defs>`
    + `<rect width="${W0}" height="${H0}" fill="rgba(8,20,18,.55)" mask="url(#tourMask)"/>` + (also.length > 1 && also.length <= 12 || also.length === 1 && u && (also[0].r - also[0].l) * (also[0].b - also[0].t) < innerWidth * innerHeight / 3 ? also : []).map(h => `<rect ${R(h)} fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 3" opacity=".75"/>`).join('');
  const cw = card.offsetWidth, ch = card.offsetHeight, m = 8, top0 = phone() ? 50 : 58, maxY = H0 - ch - m, maxX = W0 - cw - m;
  if (!u) { card.style.left = Math.round((W0 - cw) / 2) + 'px'; card.style.top = Math.round(Math.max(top0, (H0 - ch) / 2)) + 'px'; return; }
  const cx = Math.min(maxX, Math.max(m, (u.l + u.r) / 2 - cw / 2)), cands = [];
  const add = (x, y) => { x = Math.min(maxX, Math.max(m, x)); y = Math.min(maxY, Math.max(top0, y)); cands.push({ l: x, t: y, r: x + cw, b: y + ch }); };
  add(cx, u.b + 12); add(cx, u.t - ch - 12); add(m, top0); add(m, maxY); add(maxX, top0); add(maxX, maxY);
  if (!phone()) { add(u.r + 14, u.t); add(u.l - cw - 14, u.t); add(u.r + 14, u.b - ch); add(u.l - cw - 14, u.b - ch); }
  const area = r => Math.max(1, (r.r - r.l) * (r.b - r.t));
  const cost = c => 6 * ovl(c, u) / area(u) + also.reduce((a, r) => a + ovl(c, r) / area(r), 0) / Math.max(1, also.length) * 5
    + Math.hypot((c.l + c.r) / 2 - (u.l + u.r) / 2, (c.t + c.b) / 2 - (u.t + u.b) / 2) / (W0 + H0);
  const best = cands.sort((a, b) => cost(a) - cost(b))[0];
  card.style.left = Math.round(best.l) + 'px'; card.style.top = Math.round(best.t) + 'px'; }
function tourFollow() { if (!T.on) return; placeTour(false); requestAnimationFrame(tourFollow); }
async function showStep() {
  const st = T.steps[T.i], n = T.steps.length - 1; T.busy = true;
  $('#tourNext').disabled = $('#tourBack').disabled = true; $('#tourCard').classList.add('fading');
  document.body.classList.toggle('tourtall', !!st.tall);
  if (st.go) { await st.go(); await wait(phone() ? 380 : 250); }
  if (st.scrollTop) { const pan = $(st.scrollTop), t = document.querySelector(sels(st.target)[0]);
    if (t && !phone()) t.scrollIntoView({ block: 'nearest' }); else if (pan) pan.scrollTop = 0; await wait(60); }
  if (st.scrollTo) { const t = document.querySelector(st.scrollTo); if (t) t.scrollIntoView({ block: 'start' }); await wait(80); }
  $('#tourStep').textContent = st.welcome ? 'Welcome' : `Tour · ${T.i} of ${n} · ${st.title}`;
  $('#tourTitle').textContent = st.title; $('#tourText').textContent = st.text;
  $('#tourExtra').replaceChildren(...(st.extra ? [st.extra()] : []));
  $('#tourDots').replaceChildren(...(st.welcome ? [] : T.steps.slice(1).map((_, k) => el('i', { class: k + 1 === T.i ? 'on' : k + 1 < T.i ? 'past' : '' }))));
  $('#tourBack').textContent = st.welcome ? 'Not now' : 'Back'; $('#tourBack').hidden = !st.welcome && T.i <= 1;
  $('#tourNext').textContent = st.welcome ? 'Show me around' : st.done ? 'Done' : 'Next';
  $('#tourX').setAttribute('aria-label', st.welcome ? 'Close' : 'Skip the tour'); $('#tourMin').hidden = !!st.welcome || !!st.done;
  if (st.welcome || st.done) setMin(false);
  placeTour(true); $('#tourCard').classList.remove('fading');
  $('#tourNext').disabled = $('#tourBack').disabled = false; T.busy = false; if (!T.min) $('#tourNext').focus({ preventScroll: true }); }
// "Don't ask again" on the welcome card, and the same switch in About
function noteAsk() { const c = $('#tourOff'); if (c && c.checked) { store.set('vp-tour-off', '1'); syncAsk(); } }
function syncAsk() { const a = $('#tourAsk'); if (a) a.checked = store.get('vp-tour-off') !== '1'; }
$('#tourAsk').addEventListener('change', e => store.set('vp-tour-off', e.target.checked ? '0' : '1'));
syncAsk();
$('#tourNext').addEventListener('click', () => { if (T.busy) return; const st = T.steps[T.i]; if (st.welcome) noteAsk(); if (st.done) { endTour(false); return; } T.i++; showStep(); });
$('#tourBack').addEventListener('click', () => { if (T.busy) return; if (T.steps[T.i].welcome) { endTour(false); return; } if (T.i > 1) { T.i--; showStep(); } });
$('#tourX').addEventListener('click', () => endTour(T.i > 0));
// hide the card to see what's under it: the Hide button, its title bar when hidden, or a tap on the dimmed screen
$('#tourMin').addEventListener('click', e => { e.stopPropagation(); setMin(!T.min); });
$('#tourCard .bar').addEventListener('click', e => { if (T.min && !e.target.closest('.x')) setMin(false); });
$('#tourBlock').addEventListener('click', () => { const st = T.steps[T.i]; if (st && !st.welcome && !st.done) setMin(!T.min); });
$('#tourAgain').addEventListener('click', () => { if (!S.region) { $('#about').hidden = true; toast('Enter a ZIP code first, then take the tour'); return; } startTour(false); });
addEventListener('resize', () => { if (T.on) placeTour(true); });
// ---------- power company picker ----------
function openPicker() {
  const p = S.place, us = p.utils; if (!us.length) return;
  const regions = new Set(us.map(u => u.rg));
  $('#pickIntro').textContent = us.length > 1 ? `EPA lists ${us.length} electric companies for ZIP ${p.zip}. Which one sends your bill?` : `EPA lists one electric company for ZIP ${p.zip}. Is it yours?`;
  $('#pickNote').textContent = (regions.size > 1 ? 'These companies are on different grid regions, so your answer changes your power mix.' : `${us.length > 1 ? 'They\'re all' : 'It\'s'} on the ${REGIONS[us[0].rg] ? REGIONS[us[0].rg].name : us[0].rg} grid region.`) + ' EPA\'s list can miss small city, village and co-op utilities. If yours isn\'t here, pick "Mine isn\'t listed": the grid region then comes from your location, which for a local utility is almost always the same region.';
  const cur = S.util ? S.util.id : null;
  $('#pickList').replaceChildren(...us.map(u => el('button', { class: 'btn pick' + (cur === u.id ? ' on' : ''), onclick: () => choose(u) }, [
    el('span', { class: 'pn' }, [el('b', { text: uName(u) }), ALIAS[u.name] ? el('small', { text: u.name }) : '', u.pred ? el('small', { class: 'most', text: 'Most common in this ZIP' }) : '']),
    regions.size > 1 ? el('small', { class: 'prg', text: REGIONS[u.rg] ? REGIONS[u.rg].name : u.rg }) : ''])));
  $('#picker').hidden = false; setTimeout(() => { const f = $('#pickList .btn'); f && f.focus(); }, 50);
}
function choose(u) { $('#picker').hidden = true; const other = u === 'other'; if (other) u = null;
  store.set('gs-util-' + S.place.zip, u ? String(u.id) : other ? 'other' : 'unsure'); S.utilUnsure = !u && !other; S.utilOther = other;
  const before = S.rcode; applyUtil(u); if (S.rcode !== before) toast('Switched to the ' + (S.region.R ? S.region.R.name : S.rcode) + ' grid region'); }
$('#pickUnsure').addEventListener('click', () => choose(null));
$('#pickOther').addEventListener('click', () => choose('other'));
$('#picker').addEventListener('click', e => { if (e.target.id === 'picker') $('#picker').hidden = true; });

// ---------- sheets (phone) ----------
function openSheet(id) { const a = $('#side'); a.classList.add('open'); unpeek(); a.querySelectorAll('.panel').forEach(p => p.classList.toggle('open', p.id === id)); $('#layers').hidden = true; }
function closeSheets() { const a = $('#side'); a.classList.remove('open', 'peek'); a.querySelectorAll('.panel').forEach(p => p.classList.remove('open')); }
function setTab(t) { S.tab = t; store.set('vp-tab', t); $('#tabMix').hidden = t !== 'mix'; $('#tabCost').hidden = t !== 'cost';
  document.querySelectorAll('#pMix .tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t))); }
document.querySelectorAll('#pMix .tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab))); setTab(S.tab);
$('#impChk').addEventListener('change', e => { S.withImp = e.target.checked; store.set('vp-imp', S.withImp ? '1' : '0'); buildMix(); });
$('#impMore').addEventListener('click', e => { const b = $('#impBox'), open = b.hidden; b.hidden = !open; e.target.setAttribute('aria-expanded', open); e.target.textContent = open ? 'Hide details' : 'Learn more'; });
$('#mixStrip').addEventListener('click', () => { const open = $('#pMix').classList.contains('open') && !$('#side').classList.contains('peek'); open ? closeSheets() : openSheet('pMix'); });
// phone sheet: swipe it down (by its title bar, or from the top of its content) to tuck it at the bottom and see the map;
// tap the bar or swipe up to bring it back
const side = $('#side');
const openPanel = () => side.querySelector('.panel.open');
function peek() { const pan = openPanel(); if (!pan || side.classList.contains('peek')) return;
  const bar = pan.querySelector('.bar'), d = pan.offsetHeight - bar.offsetHeight;
  pan.style.transition = 'transform .16s ease-in'; pan.style.transform = `translateY(${d}px)`;
  setTimeout(() => { side.classList.add('peek'); pan.style.transition = 'none'; pan.style.transform = ''; }, 170); }
function unpeek() { if (!side.classList.contains('peek')) return; side.classList.remove('peek'); const pan = openPanel(); if (!pan) return;
  const bar = pan.querySelector('.bar'); pan.style.transition = 'none'; pan.style.transform = `translateY(${pan.offsetHeight - bar.offsetHeight}px)`;
  void pan.offsetHeight; pan.style.transition = 'transform .2s ease-out'; pan.style.transform = ''; }
side.querySelectorAll('.panel > .bar').forEach(b => b.addEventListener('click', e => { if (!phone() || e.target.closest('.x')) return; side.classList.contains('peek') ? unpeek() : peek(); }));
let sw = null;
side.addEventListener('touchstart', e => { const pan = e.target.closest('.panel.open'); if (!phone() || !pan || e.touches.length !== 1 || e.target.closest('.x')) { sw = null; return; }
  sw = { y: e.touches[0].clientY, x: e.touches[0].clientX, t: Date.now(), pan, bar: !!e.target.closest('.bar'), top: pan.scrollTop <= 0, peek: side.classList.contains('peek'), live: false, dy: 0 }; }, { passive: true });
side.addEventListener('touchmove', e => { if (!sw) return; const dy = e.touches[0].clientY - sw.y, dx = e.touches[0].clientX - sw.x;
  if (!sw.live) {
    if (sw.peek) { if (dy < -6) { sw.live = true; } else if (Math.abs(dx) > 10) { sw = null; return; } else { e.preventDefault(); return; } }
    else if (dy > 0 && (sw.bar || (sw.top && sw.pan.scrollTop <= 0)) && Math.abs(dy) >= Math.abs(dx)) { e.preventDefault(); if (dy < 6) return; sw.live = true; }
    else { if (Math.abs(dy) > 6 || Math.abs(dx) > 6) sw = null; return; } }
  e.preventDefault(); sw.dy = dy;
  if (!sw.peek) { sw.pan.style.transition = 'none'; sw.pan.style.transform = `translateY(${Math.max(0, dy)}px)`; } }, { passive: false });
side.addEventListener('touchend', () => { if (!sw || !sw.live) { sw = null; return; } const { pan, dy, t } = sw, fast = dy / Math.max(1, Date.now() - t) > 0.5;
  if (sw.peek) { if (dy < -30) unpeek(); }
  else if (dy > 70 || (fast && dy > 25)) peek();
  else { pan.style.transition = 'transform .15s ease-out'; pan.style.transform = ''; }
  sw = null; });
side.addEventListener('touchcancel', () => { if (sw && sw.pan) { sw.pan.style.transform = ''; } sw = null; });
// Regions button (top bar): turn region mode on (whole country) or off (back to plants)
$('#rvBtn').addEventListener('click', () => {
  if (!S.region) return;
  if (isRV()) { // back to plants: where you are, or near home if you were looking at the whole country
    S.rmode = false; S.selRegion = null; if (atFit()) { S.zoom = defZoom(); render(); renderQuery(); centerOn(...S.region.home); } else { render(); renderQuery(); } return; }
  S.sel = null; S.rmode = true; S.zoom = S.lv[0]; render(); renderQuery(); centerOn(W / 2, MH / 2);
  if (phone()) closeSheets(); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { const w = b.dataset.close; if (w === 'sheet') closeSheets(); else if (w === 'layers') toggleLayers(false); else if (w === 'picker') $('#picker').hidden = true; else if (w === 'sources') $('#sources').hidden = true; else $('#about').hidden = true; }));
// data sources pop-up (from About, the Your power panel, the start screen and the end of the tour)
function openSources() { $('#about').hidden = true; $('#layers').hidden = true; $('#sources').hidden = false; }
document.querySelectorAll('[data-sources]').forEach(b => b.addEventListener('click', openSources));
$('#sources').addEventListener('click', e => { if (e.target.id === 'sources') $('#sources').hidden = true; });
document.querySelectorAll('[data-about]').forEach(b => b.addEventListener('click', () => { $('#sources').hidden = true; $('#about').hidden = false; }));
$('#about').addEventListener('click', e => { if (e.target.id === 'about') $('#about').hidden = true; });
function toggleLayers(v) { const L = $('#layers'); L.hidden = v === undefined ? !L.hidden : !v; $('#layersBtn').setAttribute('aria-expanded', String(!L.hidden)); $('#layersBtn').classList.toggle('on', !L.hidden); if (!L.hidden && phone()) closeSheets(); }
$('#layersBtn').addEventListener('click', () => toggleLayers());
$('#tLines').addEventListener('change', e => { S.lines = e.target.checked; render(); });
document.querySelectorAll('#scope .btn').forEach(b => b.addEventListener('click', () => setScope(b.dataset.s)));
setScope(S.scope);
$('#tNames').addEventListener('change', e => { S.names = e.target.checked; render(); });
$('#tAnim').addEventListener('change', e => { S.anim = e.target.checked; render(); });
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { S.anim = false; $('#tAnim').checked = false; }
$('#shareBtn').addEventListener('click', async () => { const url = location.href.split('#')[0] + '#' + S.place.zip;
  try { if (navigator.share) { await navigator.share({ title: 'Voltopolis', text: 'Where does the power in ' + S.place.city + ' come from?', url }); return; } await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url); } });

// ---------- zoom / pan ----------
const snap = v => S.lv.reduce((b, l) => Math.abs(Math.log(l / v)) < Math.abs(Math.log(b / v)) ? l : b, S.lv[0]);
const stepZ = d => S.lv[Math.max(0, Math.min(S.lv.length - 1, S.lv.indexOf(S.zoom) + d))];
function focal(cx, cy) { const r = scene.getBoundingClientRect(), b = box.getBoundingClientRect(); return { fx: (cx - r.left) / S.zoom, fy: (cy - r.top) / S.zoom, bx: cx - b.left - box.clientLeft, by: cy - b.top - box.clientTop, ox: cx - r.left, oy: cy - r.top }; }
function setZoom(t, f) { if (t === S.zoom) return; S.zoom = t; render(); renderQuery();
  if (f) { box.scrollLeft = scene.offsetLeft + f.fx * t - f.bx; box.scrollTop = scene.offsetTop + f.fy * t - f.by; } }
function zoomBy(d) { const b = box.getBoundingClientRect(); setZoom(stepZ(d), focal(b.left + b.width / 2, b.top + b.height / 2)); }
function centerOn(x, y) { box.scrollLeft = scene.offsetLeft + x * S.zoom - box.clientWidth / 2; box.scrollTop = scene.offsetTop + y * S.zoom - box.clientHeight / 2; }
$('#zin').addEventListener('click', () => zoomBy(1)); $('#zout').addEventListener('click', () => zoomBy(-1));
const defZoom = () => { const pref = phone() ? 1.5 : 2; return S.lv.includes(pref) ? pref : (S.lv.find(l => l > pref) || S.lv[S.lv.length - 1]); };
$('#homeBtn').addEventListener('click', () => { if (atFit()) { S.zoom = defZoom(); render(); renderQuery(); } centerOn(...S.region.home); });
let G = null, wheelT = 0, drag = null, eat = false;
function live(k) { const t = Math.max(S.lv[0], Math.min(S.lv[S.lv.length - 1], S.zoom * k)); G.k = t / S.zoom; scene.style.transformOrigin = `${G.f.ox}px ${G.f.oy}px`; scene.style.transform = `scale(${G.k})`; $('#zread').textContent = t.toFixed(1) + '×'; }
function commit() { const g = G; G = null; if (!g) return; scene.style.transform = ''; const t = snap(S.zoom * g.k); if (t === S.zoom) { render(); return; } setZoom(t, g.f); }
const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
box.addEventListener('touchstart', e => { if (e.touches.length === 2) { e.preventDefault(); const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2; G = { d0: dist(e.touches), k: 1, f: focal(mx, my) }; } }, { passive: false });
box.addEventListener('touchmove', e => { if (G && G.d0 && e.touches.length === 2) { e.preventDefault(); live(dist(e.touches) / G.d0); } }, { passive: false });
const tend = e => { if (G && G.d0 && e.touches.length < 2) commit(); }; box.addEventListener('touchend', tend); box.addEventListener('touchcancel', tend);
box.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (!G) G = { k: 1, f: focal(e.clientX, e.clientY) }; live(G.k * Math.exp(-e.deltaY * 0.01)); clearTimeout(wheelT); wheelT = setTimeout(commit, 200); }, { passive: false });
['gesturestart', 'gesturechange'].forEach(ev => box.addEventListener(ev, e => e.preventDefault()));
box.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, sl: box.scrollLeft, st: box.scrollTop, moved: false }; });
box.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 5) { drag.moved = true; box.style.cursor = 'grabbing'; box.setPointerCapture(e.pointerId); } if (drag.moved) { box.scrollLeft = drag.sl - dx; box.scrollTop = drag.st - dy; } });
const pup = () => { if (drag && drag.moved) { eat = true; setTimeout(() => { eat = false; }, 0); } drag = null; box.style.cursor = ''; }; box.addEventListener('pointerup', pup); box.addEventListener('pointercancel', pup);
box.addEventListener('click', e => { if (eat) { e.stopPropagation(); e.preventDefault(); eat = false; } }, true);
box.addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') { zoomBy(1); e.preventDefault(); } else if (e.key === '-') { zoomBy(-1); e.preventDefault(); } });
let lastPhone = phone(), rsT = 0; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => {
  const p = phone(); if (p !== lastPhone) { lastPhone = p; if (!p) closeSheets(); if (S.place) openPlace(S.place, true); return; }
  if (!S.region || $('#app').hidden) return; const wasFit = atFit(); computeLevels(); S.zoom = wasFit ? S.lv[0] : snap(S.zoom); render(); }, 150); });

// ---------- boot ----------
const hz = location.hash.replace('#', ''); if (/^\d{5}$/.test(hz)) { zipIn.value = hz; go(hz); }
addEventListener('hashchange', () => { const z = location.hash.replace('#', ''); if (/^\d{5}$/.test(z) && (!S.place || S.place.zip !== z)) go(z); });

})();
