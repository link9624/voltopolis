// Pixel-art terrain renderer for any US region (runs in the browser, also loadable in Node for tests)
(function (root) {
  const rnd = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sm = t => t * t * (3 - 2 * t);
    const a = rnd(xi, yi), b = rnd(xi + 1, yi), c = rnd(xi, yi + 1), d = rnd(xi + 1, yi + 1), u = sm(xf), v = sm(yf); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const BAY = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const bayer = (x, y) => BAY[y & 3][x & 3] / 16;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const P = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(hex)]));
  const C = P({
    forest: ['#1f4220', '#2a5a29', '#3a7133', '#4f8a3e', '#6ea34c'],
    pine: ['#1e3d24', '#28512c', '#346636', '#4a7e43', '#6a9a52'],
    pnw: ['#13301c', '#1b4226', '#255632', '#33703f', '#4d8a50'],
    prairie: ['#6e6a2e', '#86803a', '#a09846', '#b9ae58', '#d2c56e'],
    chap: ['#5f6630', '#78803a', '#949a48', '#aeb05a', '#c6c472'],
    steppe: ['#6e6748', '#837b57', '#9a9066', '#b0a678', '#c8bf92'],
    desert: ['#9c6a3c', '#b8804a', '#cf9a5c', '#e0b472', '#efcc8e'],
    swamp: ['#3c5a2c', '#4b6e34', '#5d843e', '#739a4c', '#8fb25e'],
    tundra: ['#5b6650', '#6f7b62', '#879377', '#a1ab90', '#c3cab2'],
    mtn: ['#2c3a26', '#3d4f33', '#536843', '#6d8455', '#8ea06c'],
    rock: ['#4a4038', '#5f5348', '#77695a', '#918270', '#ad9f8b'],
    snow: ['#8d9bb0', '#aab6c8', '#c9d3e0', '#e3e9f1', '#ffffff'],
    crops: ['#5e8a32', '#79a03c', '#9db04a', '#c2b45a', '#8a6a3e', '#a58250', '#6f9a3a', '#b9c46a'],
    water: ['#10294d', '#183d6e', '#21538f', '#2f6faf', '#4f93cc', '#8cc6ea', '#d8f0ff'],
    sand: ['#d9c98f'], line: ['#fff4c2', '#e7dfb4', '#1f2e18'], city: ['#e6e8ec', '#a9adb8', '#6c7180']
  });
  // the softer, SimCity-flavored palette (dark -> light)
  const T = P({
    grass: ['#2c5527', '#3a6a31', '#487e3a', '#579146', '#6ba557'], pine: ['#2d5229', '#3b6633', '#4a7a3c', '#5a8d47', '#6fa156'],
    plains: ['#4d6531', '#5d783a', '#6d8a44', '#7f9b4f', '#93ad5e'], dry: ['#5b6a3c', '#6b7b46', '#7c8b52', '#8e9c5f', '#a2ad70'],
    steppe: ['#5e6a4c', '#6f7c5a', '#818e69', '#94a07a', '#a9b38e'], desert: ['#8f7552', '#a28661', '#b49871', '#c4a983', '#d3bb98'],
    chap: ['#4f5f35', '#617241', '#73854e', '#87985d', '#9cab70'], swamp: ['#2d5836', '#3a6a41', '#477d4c', '#558f58', '#68a368'],
    tundra: ['#566553', '#687865', '#7c8b78', '#919f8c', '#a9b5a4'], pnw: ['#284b2c', '#335d37', '#3f7042', '#4c834e', '#5e965d'],
    rock: ['#4a453f', '#5e584f', '#746c61', '#8a8174', '#a2988a'], snow: ['#9aaabd', '#b8c5d4', '#d3dde7', '#e9eef3', '#fbfcfd'],
    fields: ['#517a35', '#5b843b', '#4b7332', '#66903f', '#578038', '#8f9653', '#9a9e5b', '#857a54'],
    tf: ['#1c3a1d', '#2c5529', '#467a3c'], tp: ['#183824', '#265036', '#3c6e49'], tw: ['#132f1b', '#1f4427', '#33653b'], ts: ['#1d4124', '#2c5a32', '#447c47'], tc: ['#3a4a28', '#4d6034', '#6a7f48'],
    shrub: ['#7d7550']
  }); T.shrub = T.shrub[0];
  // rough lon/lat polygons (hand-drawn) for terrain character
  const MTN = [
    { k: 'app', ridge: 'diag', snow: false, amp: 0.8, p: [[-86, 34.2], [-84.5, 34.5], [-83, 35.2], [-81, 36.2], [-79.5, 37.3], [-78.3, 38.7], [-77.3, 40], [-76, 41.2], [-74.5, 42], [-73.6, 43.5], [-72, 44.4], [-70.6, 45.1], [-69, 46], [-68.6, 47], [-70.5, 47], [-71.8, 46.2], [-73.5, 45], [-75, 44.6], [-75.8, 43], [-77.6, 42], [-79.5, 41.6], [-80.6, 40.3], [-81.6, 38.8], [-82.6, 37.6], [-84, 36.6], [-85.2, 35.3]] },
    { k: 'ozark', ridge: '', snow: false, amp: 0.45, p: [[-94.6, 35.7], [-92, 35.5], [-90.7, 36.8], [-91.5, 38.1], [-93.6, 37.9], [-94.7, 36.8]] },
    { k: 'rocky', ridge: '', snow: true, amp: 1, p: [[-106.6, 32.8], [-105.3, 33.5], [-105, 36], [-104.8, 38.5], [-105.1, 40.5], [-105.4, 41.4], [-106.8, 42.4], [-107.4, 43.6], [-109.4, 44.6], [-110, 45.6], [-110.4, 47.2], [-112.4, 48.6], [-113.4, 49.4], [-116.6, 49.4], [-117.2, 47.6], [-115.6, 46], [-114.4, 45], [-113, 44.2], [-111.3, 43.5], [-110.9, 42], [-111.5, 40.8], [-111.9, 39.4], [-110.6, 38.4], [-108.6, 37.5], [-108.1, 36], [-107.6, 34.4], [-108.4, 33]] },
    { k: 'uinta', ridge: '', snow: true, amp: 0.8, p: [[-111.5, 41.9], [-109.2, 40.9], [-109.4, 40.4], [-111.8, 40.3], [-112, 41.2]] },
    { k: 'sierra', ridge: '', snow: true, amp: 1, p: [[-121.6, 40.3], [-120, 39.6], [-118.2, 37.4], [-117.8, 35.8], [-118.6, 35.2], [-119.6, 36.6], [-120.5, 38], [-121.4, 39.4]] },
    { k: 'cascade', ridge: '', snow: true, amp: 1, p: [[-122.4, 41.2], [-121.2, 42.4], [-121.4, 44.6], [-121, 46.6], [-120.4, 48.9], [-121.8, 49.1], [-122, 47], [-122.3, 45], [-122.6, 43]] },
    { k: 'olympic', ridge: '', snow: true, amp: 0.8, p: [[-124.2, 47.4], [-123.2, 47.5], [-123.1, 48], [-124, 48.1]] },
    { k: 'coastn', ridge: '', snow: false, amp: 0.55, p: [[-124.3, 40.4], [-123, 41.6], [-123.5, 44], [-123.4, 46.2], [-123.9, 46.9], [-124.2, 46], [-124.1, 43.5], [-124.5, 41.5]] },
    { k: 'coasts', ridge: '', snow: false, amp: 0.6, p: [[-123.6, 39.6], [-122.3, 38.1], [-121.6, 36.8], [-120.1, 35], [-118.6, 34.4], [-117.4, 34.3], [-116.4, 33.5], [-116.8, 32.6], [-117.6, 33.4], [-118.4, 34], [-120.6, 34.9], [-121.9, 36.4], [-122.8, 37.9], [-123.9, 39.7]] },
    { k: 'basin', ridge: 'ns', snow: false, amp: 0.7, p: [[-120, 41.9], [-112.2, 41.9], [-112.6, 38], [-114.2, 36.2], [-116.8, 35.6], [-118.3, 37.3], [-119.8, 39]] },
    { k: 'bighorn', ridge: '', snow: true, amp: 0.7, p: [[-108, 45], [-106.9, 44.8], [-107, 44], [-107.8, 44.1]] },
    { k: 'black', ridge: '', snow: false, amp: 0.5, p: [[-104.1, 44.4], [-103.3, 44.6], [-103.3, 43.6], [-103.9, 43.5]] },
    { k: 'akrange', ridge: '', snow: true, amp: 1, p: [[-154, 61], [-149, 63.7], [-143, 63.2], [-141, 62.3], [-144, 61.6], [-150, 61.2]] },
    { k: 'chugach', ridge: '', snow: true, amp: 1, p: [[-151, 60.4], [-146, 61.3], [-141, 60.6], [-137, 59], [-139, 59], [-144, 60.1], [-149, 59.8]] },
    { k: 'brooks', ridge: '', snow: true, amp: 0.9, p: [[-163, 68.3], [-152, 68.6], [-141, 69.2], [-141, 68.2], [-152, 67.6], [-161, 67.6]] },
    { k: 'hawaii', ridge: '', snow: false, amp: 1, p: [[-155.95, 19.15], [-155.1, 19.3], [-155, 19.75], [-155.6, 20.2], [-156, 19.7]] }
  ];
  const BIOME_POLYS = [
    { b: 'steppe', p: [[-121.2, 48.6], [-116.6, 48.6], [-111, 45.2], [-104.2, 44.4], [-104.2, 41], [-108, 37.4], [-114.4, 38], [-117.4, 37.4], [-120, 39.6], [-121.4, 42]] },
    { b: 'desert', p: [[-120.4, 34.2], [-117.4, 37.4], [-114.6, 38], [-112.2, 37.4], [-109.6, 36], [-106.4, 34.4], [-103.2, 31.6], [-104.2, 29.4], [-106.6, 31.7], [-111, 31.2], [-114.9, 32.4], [-117.1, 32.6], [-116.2, 34]] },
    { b: 'crops', p: [[-122.4, 40.4], [-121.4, 40.4], [-118.8, 35.2], [-119.6, 34.9], [-122.3, 38.3]] },
    { b: 'crops', p: [[-115.9, 33.4], [-115.2, 33.4], [-114.9, 32.6], [-115.8, 32.6]] }
  ];
  function biomeAt(lon, lat) {
    if (lat > 58) return lon < -150 && lat > 66 ? 'tundra' : (lat > 64 ? 'tundra' : 'pnw');
    if (lat < 23 && lon < -150) return 'swamp';
    if (lon < -121.2 && lat > 41.5) return 'pnw';
    if (lon < -116) return lat > 42 ? 'steppe' : ((lon < -119.3 || (lat > 34.8 && lon < -118.3) || (lat < 34.6 && lon < -116.9)) ? 'chap' : 'desert');
    if (lon < -104) return lat > 41 ? 'steppe' : (lat < 34 ? 'desert' : 'steppe');
    if (lon < -97.6) return lat < 30 ? 'prairie' : 'prairie';
    if (lon < -82.5 && lat > 36.6 && lat < 46.2) return 'crops';
    if (lat < 27.4 && lon > -82.5) return 'swamp';
    if (lat < 36.6) return 'pine';
    return 'forest';
  }
  const CITIES = [['New York', 40.71, -74.0, 1], ['Los Angeles', 34.05, -118.24, 1], ['Chicago', 41.88, -87.63, 1], ['Houston', 29.76, -95.37, 1], ['Phoenix', 33.45, -112.07, 1], ['Philadelphia', 39.95, -75.17, 1], ['San Antonio', 29.42, -98.49, 1], ['San Diego', 32.72, -117.16, 1], ['Dallas', 32.78, -96.8, 1], ['San Jose', 37.34, -121.89, 2], ['Austin', 30.27, -97.74, 1], ['Jacksonville', 30.33, -81.66, 2], ['Fort Worth', 32.76, -97.33, 2], ['Columbus', 39.96, -83.0, 1], ['Charlotte', 35.23, -80.84, 1], ['Indianapolis', 39.77, -86.16, 1], ['San Francisco', 37.77, -122.42, 1], ['Seattle', 47.61, -122.33, 1], ['Denver', 39.74, -104.99, 1], ['Washington', 38.9, -77.04, 1], ['Nashville', 36.16, -86.78, 1], ['Oklahoma City', 35.47, -97.52, 1], ['El Paso', 31.76, -106.49, 2], ['Boston', 42.36, -71.06, 1], ['Portland', 45.52, -122.68, 1], ['Las Vegas', 36.17, -115.14, 1], ['Detroit', 42.33, -83.05, 1], ['Memphis', 35.15, -90.05, 2], ['Louisville', 38.25, -85.76, 2], ['Baltimore', 39.29, -76.61, 2], ['Milwaukee', 43.04, -87.91, 2], ['Albuquerque', 35.08, -106.65, 1], ['Tucson', 32.22, -110.97, 2], ['Fresno', 36.74, -119.79, 2], ['Sacramento', 38.58, -121.49, 1], ['Kansas City', 39.1, -94.58, 1], ['Atlanta', 33.75, -84.39, 1], ['Omaha', 41.26, -95.93, 2], ['Raleigh', 35.78, -78.64, 2], ['Miami', 25.76, -80.19, 1], ['Minneapolis', 44.98, -93.27, 1], ['Tulsa', 36.15, -95.99, 2], ['Wichita', 37.69, -97.34, 2], ['New Orleans', 29.95, -90.07, 1], ['Cleveland', 41.5, -81.69, 2], ['Tampa', 27.95, -82.46, 1], ['Orlando', 28.54, -81.38, 2], ['Pittsburgh', 40.44, -80.0, 1], ['St. Louis', 38.63, -90.2, 1], ['Cincinnati', 39.1, -84.51, 2], ['Salt Lake City', 40.76, -111.89, 1], ['Boise', 43.62, -116.2, 2], ['Spokane', 47.66, -117.43, 2], ['Richmond', 37.54, -77.44, 2], ['Norfolk', 36.85, -76.29, 2], ['Buffalo', 42.89, -78.88, 2], ['Albany', 42.65, -73.75, 2], ['Hartford', 41.76, -72.68, 2], ['Providence', 41.82, -71.41, 2], ['Portland ME', 43.66, -70.26, 2], ['Burlington', 44.48, -73.21, 2], ['Charleston', 32.78, -79.93, 2], ['Savannah', 32.08, -81.09, 2], ['Birmingham', 33.52, -86.8, 2], ['Jackson', 32.3, -90.18, 2], ['Little Rock', 34.75, -92.29, 2], ['Des Moines', 41.59, -93.62, 2], ['Madison', 43.07, -89.4, 2], ['Green Bay', 44.51, -88.01, 2], ['Fargo', 46.88, -96.79, 2], ['Sioux Falls', 43.55, -96.73, 2], ['Billings', 45.78, -108.5, 2], ['Cheyenne', 41.14, -104.82, 2], ['Rapid City', 44.08, -103.23, 2], ['Reno', 39.53, -119.81, 2], ['Bakersfield', 35.37, -119.02, 2], ['Eugene', 44.05, -123.09, 2], ['Anchorage', 61.22, -149.9, 1], ['Fairbanks', 64.84, -147.72, 2], ['Juneau', 58.3, -134.42, 2], ['Honolulu', 21.31, -157.86, 1], ['Hilo', 19.72, -155.09, 2], ['Corpus Christi', 27.8, -97.4, 2], ['Lubbock', 33.58, -101.86, 2], ['Amarillo', 35.22, -101.83, 2], ['Shreveport', 32.53, -93.75, 2], ['Baton Rouge', 30.45, -91.19, 2], ['Mobile', 30.69, -88.04, 2], ['Tallahassee', 30.44, -84.28, 2], ['Knoxville', 35.96, -83.92, 2], ['Roanoke', 37.27, -79.94, 2], ['Charleston WV', 38.35, -81.63, 2], ['Columbia', 34.0, -81.03, 2], ['Greenville', 34.85, -82.4, 2], ['Lexington', 38.04, -84.5, 2], ['Toledo', 41.65, -83.54, 2], ['Grand Rapids', 42.96, -85.67, 2], ['Duluth', 46.79, -92.1, 2], ['Santa Fe', 35.69, -105.94, 2], ['Flagstaff', 35.2, -111.65, 2], ['Missoula', 46.87, -113.99, 2], ['San Juan', 18.47, -66.11, 1]];
  const STATE_ABBR = { Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY', 'Puerto Rico': 'PR' };

  // Scanline-fill polygons (array of rings in pixel coords) into a raster with value v
  function fillPolys(ras, W, H, rings, v) {
    const edges = []; let y0 = 1e9, y1 = -1e9;
    rings.forEach(r => { for (let i = 0; i < r.length - 1; i++) { edges.push([r[i], r[i + 1]]); y0 = Math.min(y0, r[i][1]); y1 = Math.max(y1, r[i][1]); } });
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
      const sy = y + 0.5, xs = [];
      for (const [[ax, ay], [bx, by]] of edges) if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + (sy - ay) / (by - ay) * (bx - ax));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5)); for (let x = a; x <= b; x++) ras[y * W + x] = v; }
    }
  }

  // view = { lon0, lat0, K, TILT, W, H }
  function makeProj(v) { const c = Math.cos(v.lat0 * Math.PI / 180);
    return { fwd: (lon, lat) => [(lon - v.lon0) * c * v.K + v.W / 2, (v.lat0 - lat) * v.K * v.TILT + v.H / 2],
      inv: (x, y) => [v.lon0 + (x - v.W / 2) / (c * v.K), v.lat0 - (y - v.H / 2) / (v.K * v.TILT)],
      bbox: () => { const lonR = v.W / 2 / (c * v.K) + 1, latR = v.H / 2 / (v.K * v.TILT) + 1; return [v.lon0 - lonR, v.lat0 - latR, v.lon0 + lonR, v.lat0 + latR]; } }; }

  function render(geo, statesFC, v, SLAB = 10) {
    const { W } = v, MH = v.H, H = MH + SLAB; const pr = makeProj(v); const [bx0, by0, bx1, by1] = pr.bbox();
    const inView = ring => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of ring) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } return !(b < bx0 || a > bx1 || d < by0 || c > by1); };
    const proj = rings => rings.map(r => r.map(([lo, la]) => pr.fwd(lo, la)));
    const id = new Int16Array(W * MH).fill(-1); // -1 water, -3 foreign land, >=0 state index
    geo.foreign.forEach(poly => { if (inView(poly[0])) fillPolys(id, W, MH, proj(poly), -3); });
    statesFC.features.forEach((f, si) => { const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; polys.forEach(poly => { if (inView(poly[0])) fillPolys(id, W, MH, proj(poly), si); }); });
    geo.lakes.forEach(poly => { if (inView(poly[0])) fillPolys(id, W, MH, proj(poly), -1); });
    // biome + mountain rasters
    const NAMES = ['forest', 'pine', 'pnw', 'prairie', 'steppe', 'desert', 'swamp', 'tundra', 'crops', 'chap'];
    const bio = new Uint8Array(W * MH), mtn = new Int8Array(W * MH).fill(-1);
    for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) { const [lo, la] = pr.inv(x + 0.5, y + 0.5), jx = (vn(lo * 0.9 + 50, la * 0.9) * 0.65 + vn(lo * 2.7, la * 2.7 + 9) * 0.35 - 0.5) * 3.2, jy = (vn(lo * 0.9, la * 0.9 + 70) - 0.5) * 1.6; bio[y * W + x] = NAMES.indexOf(biomeAt(lo + jx, la + jy)); }
    BIOME_POLYS.forEach(bp => { if (inView(bp.p)) fillPolys(bio, W, MH, proj([bp.p.concat([bp.p[0]])]), NAMES.indexOf(bp.b)); });
    { const q0 = 64 / v.K, b2 = new Uint8Array(W * MH); for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) { const X = Math.min(W - 1, Math.max(0, Math.round(x + (vn(x * q0 / 13, y * q0 / 13) - 0.5) * 26 / q0))), Y = Math.min(MH - 1, Math.max(0, Math.round(y + (vn(x * q0 / 13 + 40, y * q0 / 13 + 40) - 0.5) * 18 / q0))); b2[y * W + x] = bio[Y * W + X]; } bio.set(b2); }
    MTN.forEach((m, mi) => { if (inView(m.p)) fillPolys(mtn, W, MH, proj([m.p.concat([m.p[0]])]), mi); });
    // ---------- elevation: soft mountain masks + ridged noise, gentle rolling ground elsewhere ----------
    const p = 64 / v.K; // geography is designed at 64 px/degree; smaller maps sample it more coarsely
    const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03 + 17, y * 2.03 + 9) * 0.25 + vn(x * 4.1 + 3, y * 4.1 + 31) * 0.15 + vn(x * 8.3 + 11, y * 8.3 + 5) * 0.1;
    const ridged = (x, y) => { let s = 0, a = 0.55, f = 1; for (let o = 0; o < 4; o++) { const n = 1 - Math.abs(vn(x * f + o * 13.7, y * f + o * 7.1) * 2 - 1); s += n * n * a; a *= 0.5; f *= 2.07; } return s; };
    const R = Math.max(3, Math.round(30 / p));
    const md = new Int16Array(W * MH); { let qq = []; for (let i = 0; i < W * MH; i++) { if (mtn[i] < 0) { md[i] = 0; qq.push(i); } else md[i] = R + 1; }
      for (let d = 1; d <= R; d++) { const nq = []; for (const i of qq) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= MH) continue; const j = Y * W + X; if (md[j] > d) { md[j] = d; nq.push(j); } } } qq = nq; } }
    const Hh = new Float32Array(W * MH);
    for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) { const i = y * W + x, gx = x * p, gy = y * p;
      let h = 0.11 * (fbm(gx / 60, gy / 42) - 0.45); const mi = mtn[i];
      if (mi >= 0) { const m = MTN[mi]; let t = Math.min(1, md[i] / R); t = Math.max(0, Math.min(1, t + (vn(gx / 11, gy / 11) - 0.5) * 0.5 * (1 - t))); t = t * t * (3 - 2 * t);
        let r = ridged(gx / 34, gy / 26);
        if (m.ridge === 'diag') { const u = gx * 0.42 + gy * 0.96, w = -gx * 0.96 + gy * 0.42; r = 0.45 * r + 0.55 * ridged(u / 70, w / 15); } // long NE-SW ridges
        if (m.ridge === 'ns') r = 0.4 * r + 0.6 * ridged(gx / 13, gy / 55); // basin-and-range: short N-S ranges
        h += m.amp * t * (0.18 + 0.9 * Math.pow(r, 1.25)); }
      Hh[i] = h; }
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= MH) ? -2 : id[y * W + x];
    const dist = new Int16Array(W * MH).fill(99); let q = [];
    for (let i = 0; i < W * MH; i++) if (id[i] !== -1) { dist[i] = 0; q.push(i); }
    for (let d = 1; d <= 8; d++) { const nq = []; for (const i of q) { const x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= MH) continue; const j = Y * W + X; if (dist[j] > d) { dist[j] = d; nq.push(j); } } } q = nq; }
    const usStateName = si => statesFC.features[si].properties.name;
    // ---------- land colors (computed once; only the water animates) ----------
    const RAMP = { forest: T.grass, pine: T.pine, pnw: T.pnw, prairie: T.plains, steppe: T.steppe, desert: T.desert, swamp: T.swamp, tundra: T.tundra, crops: T.grass, chap: T.chap };
    const TREES = { forest: [T.tf, 0.43], pine: [T.tp, 0.45], pnw: [T.tw, 0.32], swamp: [T.ts, 0.56], chap: [T.tc, 0.66], tundra: [T.tw, 0.7] };
    const ARID = { desert: 1, steppe: 1, chap: 1, prairie: 1 };
    const land = new Uint8ClampedArray(W * H * 4), surf = new Uint8Array(W * MH); // surf: 0 ground, 1 rock, 2 snow
    const put = (img, x, y, c) => { const i = (y * W + x) * 4; img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; img[i + 3] = 255; };
    const shadeAt = (x, y) => { const xl = Math.max(0, x - 1), xr = Math.min(W - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(MH - 1, y + 1);
      return 0.5 + ((Hh[y * W + xl] - Hh[y * W + xr]) + (Hh[yu * W + x] - Hh[yd * W + x]) * 1.2) * 7.5 / p; };
    const pick = (ramp, L) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(L)))];
    const fw = Math.max(3, Math.round(16 / p)), fh = Math.max(2, Math.round(10 / p));
    for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, s = id[i]; if (s === -1) continue;
      const gx = x * p, gy = y * p, b = bayer(x, y), r = rnd(x, y), bn = NAMES[bio[i]], h = Hh[i], sh = shadeAt(x, y), lat = v.lat0 - (y - MH / 2) / (v.K * v.TILT);
      let c, L = sh * 4 + (b - 0.5) * 0.9;
      const mi = mtn[i], m = mi >= 0 ? MTN[mi] : null;
      const snowLine = m && m.snow ? 0.86 + (40 - lat) * 0.012 : 99, rockLine = m ? (m.ridge === 'diag' || !m.snow && !ARID[bn] ? 99 : bn === 'desert' ? 0.3 : m.snow ? 0.66 : 0.42) : 99;
      if (h > snowLine + (b - 0.5) * 0.08) { c = pick(T.snow, L + 0.6); surf[i] = 2; }
      else if (h > rockLine + (b - 0.5) * 0.1) { c = pick(T.rock, L); surf[i] = 1; }
      else if (m && h > 0.16 && bn !== 'desert' && bn !== 'tundra') { c = pick(bn === 'pnw' ? T.pnw : T.pine, L + (vn(gx / 9, gy / 6) - 0.5) * 0.8); } // forested slopes
      else if (bn === 'crops' && !m) { // farmland: big soft fields, mostly green, a few wheat and plowed ones
        const fy = Math.floor(y / fh), fx = Math.floor((x + Math.floor(rnd(fy, 5) * fw)) / fw), k = rnd(fx * 7 + 3, fy * 13 + 1);
        const f = T.fields[k < 0.7 ? Math.floor(k / 0.7 * 5) : k < 0.88 ? 5 + (k > 0.8 ? 1 : 0) : 7];
        const tone = (sh - 0.5) * 0.45 + (vn(gx / 9, gy / 6) - 0.5) * 0.06 + (r < 0.04 ? -0.04 : 0); c = [f[0] * (1 + tone), f[1] * (1 + tone), f[2] * (1 + tone)];
      } else {
        let ramp = RAMP[bn] || T.grass;
        if (bn === 'prairie') { const lon = v.lon0 + (x - W / 2) / (Math.cos(v.lat0 * Math.PI / 180) * v.K); if (b < Math.max(0, Math.min(1, (-98 - lon) / 5)) * 0.85) ramp = T.dry; }
        L += (vn(gx / 9, gy / 6) - 0.5) * 1.1 + (vn(gx / 40, gy / 30) - 0.5) * 0.8; c = pick(ramp, L);
        if (r < 0.035) c = ramp[Math.max(0, Math.round(L) - 1)] || ramp[0]; else if (r > 0.975) c = ramp[Math.min(4, Math.round(L) + 1)] || ramp[4]; // grass speckle
        if ((bn === 'desert' || bn === 'steppe' || bn === 'chap') && r > 0.982) c = bn === 'desert' ? T.shrub : T.tc[1]; // shrubs
        const tr = TREES[bn]; // forests: darker canopy tint here, individual trees stamped below on big maps
        if (tr && v.K < 30 && fbm(gx / 26, gy / 26) > tr[1] && r > 0.2) c = pick(tr[0], L * 0.6);
      }
      put(land, x, y, c);
    }
    // trees, SimCity-style: little 3x4 sprites on a jittered grid where the forest density is high enough
    if (v.K >= 30) for (let y0 = 0; y0 < MH - 4; y0 += 3) for (let x0 = 0; x0 < W - 3; x0 += 3) {
      const ox = Math.floor(rnd(x0, y0 + 99) * 2), oy = Math.floor(rnd(y0, x0 + 77) * 2), x = x0 + ox, y = y0 + oy, i = y * W + x;
      if (id[i] === -1 || surf[i]) continue; const mi = mtn[i], bn0 = NAMES[bio[i]], bn = mi >= 0 && Hh[i] > 0.16 && bn0 !== 'desert' && bn0 !== 'tundra' ? (bn0 === 'pnw' ? 'pnw' : 'pine') : bn0, tr = TREES[bn]; if (!tr) continue;
      if (fbm(x * p / 26, y * p / 26) < tr[1] || rnd(x * 3, y * 5) < 0.18) continue;
      const sh = shadeAt(x, y), tc = tr[0], dk = sh < 0.42 ? 1 : 0, hi = tc[Math.min(2, 2 - dk)], mid = tc[1 - (dk && 1 ? 0 : 0)], lo = tc[0];
      const pts = [[1, 0, hi], [0, 1, hi], [1, 1, mid], [2, 1, mid], [0, 2, mid], [1, 2, dk ? lo : mid], [2, 2, lo], [1, 3, lo]];
      for (const [dx, dy, col] of pts) { const X = x + dx, Y = y + dy; if (X < W && Y < MH && id[Y * W + X] !== -1 && !surf[Y * W + X]) put(land, X, Y, col); }
    }
    // Canada/Mexico faded, beaches, borders
    for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) { const i = y * W + x, s = id[i]; if (s === -1) continue; const o = i * 4;
      if (s === -3) { land[o] = land[o] * 0.6 + 46; land[o + 1] = land[o + 1] * 0.6 + 50; land[o + 2] = land[o + 2] * 0.6 + 48; }
      if (at(x + 1, y) === -1 || at(x - 1, y) === -1 || at(x, y + 1) === -1 || at(x, y - 1) === -1) put(land, x, y, (x + y) % 5 ? C.sand[0] : [224, 214, 168]); }
    for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) { const s = id[y * W + x]; if (s < 0 && s !== -3) continue; const e = at(x + 1, y), d = at(x, y + 1);
      const diff = (e >= 0 || e === -3) && e !== s || (d >= 0 || d === -3) && d !== s; if (!diff) continue;
      const national = s === -3 || e === -3 || d === -3;
      if (national) { if ((x + y) % 3 !== 2) put(land, x, y, [212, 120, 90]); } else put(land, x, y, C.line[0]);
      if (at(x, y + 1) !== -1 && y + 1 < MH) { const j = ((y + 1) * W + x) * 4; land[j] *= 0.55; land[j + 1] *= 0.55; land[j + 2] *= 0.55; } }
    // slab under the map edge
    for (let x = 0; x < W; x++) for (let k = 0; k < SLAB; k++) { const y = MH + k, water = at(x, MH - 1) === -1; let c;
      if (water) c = k < 6 ? (k < 1 ? C.water[3] : (x + k) % 2 ? C.water[1] : C.water[2]) : [42, 34, 48];
      else c = k === 0 ? [63, 115, 48] : k < 3 ? [127, 98, 70] : k < 6 ? (rnd(x, k) < 0.2 ? [162, 130, 93] : [93, 70, 50]) : k < 9 ? (rnd(x, k) < 0.25 ? [87, 88, 102] : [52, 50, 63]) : [26, 20, 32];
      if (k === SLAB - 1) c = [26, 20, 32]; put(land, x, y, c); }
    function base(timeFrame) { // water only changes between frames
      const img = new Uint8ClampedArray(land);
      for (let y = 0; y < MH; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (id[i] !== -1) continue; const d = dist[i], wv = C.water, b = bayer(x, y); let c;
        if (d === 1) c = ((x + y + timeFrame) % 3 === 0) ? wv[6] : wv[5]; else if (d <= 3) c = wv[4]; else if (d <= 6) c = b < 0.5 ? wv[3] : wv[4]; else c = b < 0.25 ? wv[2] : wv[3];
        const w = (x + 3 * y + timeFrame * 4) % 23; if (d > 3 && (w === 0 || w === 1) && rnd((x / 6) | 0, y) < 0.35) c = wv[5];
        put(img, x, y, c); }
      return img;
    }
    const frames = [0, 1, 2].map(base);
    const cityPx = [];
    CITIES.forEach(([n, la, lo, tier]) => { const [cx, cy] = pr.fwd(lo, la); if (cx < 4 || cy < 4 || cx > W - 4 || cy > MH - 4) return; cityPx.push({ n, x: cx, y: cy, tier });
    });
    // state label anchors: centroid of biggest in-view polygon area, clamped
    const stateLabels = [];
    statesFC.features.forEach((f, si) => { const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      let best = null, ba = 0; polys.forEach(poly => { const r = poly[0].map(([lo, la]) => pr.fwd(lo, la)); let a = 0, cx = 0, cy = 0;
        for (let i = 0; i < r.length - 1; i++) { const k = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; a += k; cx += (r[i][0] + r[i + 1][0]) * k; cy += (r[i][1] + r[i + 1][1]) * k; }
        if (Math.abs(a) > ba) { ba = Math.abs(a); best = [cx / (3 * a), cy / (3 * a)]; } });
      if (!best || ba < 2 * 400) return; let [x, y] = best; if (x < 10 || y < 8 || x > W - 10 || y > MH - 8) return;
      if (id[Math.round(y) * W + Math.round(x)] !== si) return;
      const name = usStateName(si); stateLabels.push({ n: name.toUpperCase(), a: STATE_ABBR[name] || name, x, y }); });
    return { W, H, MH, frames, id, stateLabels, cityPx, proj: pr };
  }
  root.Terrain = { render, makeProj, CITIES };
})(typeof window !== 'undefined' ? window : globalThis);
