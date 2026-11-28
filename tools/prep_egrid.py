"""Build Voltopolis data from EPA eGRID2023 (plants + subregion mixes) and EPA Power Profiler (ZIP -> utility -> subregion).

Usage (from tools/):
  python3 prep_egrid.py raw/egrid2023_data_rev2.xlsx raw/power-profiler/app/data

Inputs:
  egrid2023_data_rev2.xlsx  (https://www.epa.gov/egrid/detailed-data)
  power-profiler/app/data/zip.csv, subregion.json  (https://github.com/USEPA/power-profiler)
  zipcodes npm package (ZIP centroids)
Outputs (../docs/data): plants.json, regions.json, zips/0-9.json
"""
import csv, json, sys, collections, subprocess, os
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
XLSX = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw', 'egrid2023_data_rev2.xlsx')
PP = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'raw', 'power-profiler', 'app', 'data')
OUT = os.path.join(HERE, '..', 'docs', 'data')
os.makedirs(OUT + '/zips', exist_ok=True)

wb = openpyxl.load_workbook(XLSX, read_only=True)
def sheet(name):
    it = wb[name].iter_rows(values_only=True); next(it); codes = next(it); ix = {c: i for i, c in enumerate(codes) if c}
    return ix, it

# ---- generator online years ----
ix, it = sheet('GEN23'); first = {}
for r in it:
    o, y = r[ix['ORISPL']], r[ix['GENYRONL']]
    if o is None or not y: continue
    try: y = int(y)
    except Exception: continue
    first[o] = min(first.get(o, 9999), y)

# ---- plants ----
def fuel_of(cat, prm):
    if cat == 'BIOMASS': return 'waste' if prm in ('MSW', 'MSB', 'LFG', 'OBG') else 'biomass'
    if cat == 'OTHF': return 'storage' if prm == 'MWH' else 'other'
    return {'COAL': 'coal', 'OIL': 'oil', 'GAS': 'gas', 'NUCLEAR': 'nuclear', 'HYDRO': 'hydro', 'WIND': 'wind', 'SOLAR': 'solar', 'GEOTHERMAL': 'geo', 'OFSL': 'other'}.get(cat, 'other')

ix, it = sheet('PLNT23'); regions = []; rix = {}; plants = []
for r in it:
    if r[ix['ORISPL']] is None or r[ix['LAT']] is None: continue
    sr = r[ix['SUBRGN']] or ''
    if sr not in rix: rix[sr] = len(regions); regions.append(sr)
    gen = r[ix['PLNGENAN']] or 0
    name = str(r[ix['PNAME']])[:48]
    op = (r[ix['OPRNAME']] or r[ix['UTLSRVNM']] or '')[:44]
    plants.append([name, fuel_of(r[ix['PLFUELCT']], r[ix['PLPRMFL']]), round(float(r[ix['NAMEPCAP']] or 0), 1),
                   round(float(r[ix['LAT']]), 4), round(float(r[ix['LON']]), 4), round(gen / 1000, 1), op,
                   first.get(r[ix['ORISPL']], 0) if first.get(r[ix['ORISPL']], 9999) < 9999 else 0, rix[sr], int(r[ix['ORISPL']]), r[ix['PSTATABB']] or ''])
json.dump({'fields': ['name', 'fuel', 'mw', 'lat', 'lon', 'gwh', 'operator', 'year', 'region', 'eia_id', 'state'], 'regions': regions,
           'source': 'EPA eGRID2023 rev2 (2023 data, released June 2025)', 'plants': plants}, open(OUT + '/plants.json', 'w'), separators=(',', ':'))
print('plants', len(plants), 'regions in plants', len(regions))

# ---- region mixes ----
ix, it = sheet('SRL23'); mixes = {}
for r in it:
    sr = r[ix['SUBRGN']]
    if not sr: continue
    pct = lambda c: round(100 * float(r[ix[c]] or 0), 2)
    mixes[sr] = {'name': r[ix['SRNAME']], 'twh': round(float(r[ix['SRNGENAN']] or 0) / 1e6, 1), 'mw': round(float(r[ix['SRNAMEPCAP']] or 0)),
                 'mix': {'coal': pct('SRCLPR'), 'oil': pct('SROLPR'), 'gas': pct('SRGSPR'), 'nuclear': pct('SRNCPR'), 'hydro': pct('SRHYPR'),
                         'biomass': pct('SRBMPR'), 'wind': pct('SRWIPR'), 'solar': pct('SRSOPR'), 'geo': pct('SRGTPR'), 'otherfossil': pct('SROFPR'), 'unknown': pct('SROPPR')}}
# geometry (representational subregion map), thinned
def thin(ring, tol=0.03):
    out = [ring[0]]
    for p in ring[1:-1]:
        q = out[-1]
        if abs(p[0] - q[0]) + abs(p[1] - q[1]) >= tol: out.append(p)
    out.append(ring[-1]); return [[round(x, 3), round(y, 3)] for x, y in out]
sj = json.load(open(PP + '/subregion.json'))
for f in sj['features']:
    p = f['properties']; g = f.get('geometry')
    if 'name' not in p or not g or p['name'] not in mixes: continue
    polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    mixes[p['name']]['geo'] = [[thin(r) for r in poly if len(r) > 3] for poly in polys]
# label anchor: the interior point of the largest polygon farthest from its edges (grid search)
import math
def label_point(polys):
    c = 0.8  # rough lon scale at US latitudes
    def area(r): return abs(sum((r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]) for i in range(len(r) - 1))) / 2
    def inside(x, y, r):
        k = False; j = len(r) - 1
        for i in range(len(r)):
            (xi, yi), (xj, yj) = r[i], r[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: k = not k
            j = i
        return k
    big = max(polys, key=lambda pl: area(pl[0]))
    edges = [(r[i], r[i + 1]) for pl in polys for r in pl for i in range(len(r) - 1)]
    def dist(x, y):
        best = 1e9
        for (ax, ay), (bx, by) in edges:
            ax2, bx2, x2 = ax * c, bx * c, x * c; dx, dy = bx2 - ax2, by - ay
            t = max(0, min(1, ((x2 - ax2) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1)))
            best = min(best, math.hypot(x2 - ax2 - t * dx, y - ay - t * dy))
        return best
    xs = [q[0] for q in big[0]]; ys = [q[1] for q in big[0]]; bestp, bd = None, -1
    for gi in range(28):
        for gj in range(28):
            x = min(xs) + (max(xs) - min(xs)) * (gi + 0.5) / 28; y = min(ys) + (max(ys) - min(ys)) * (gj + 0.5) / 28
            if not inside(x, y, big[0]) or any(inside(x, y, h) for h in big[1:]): continue
            d = dist(x, y)
            if d > bd: bd, bestp = d, (round(x, 2), round(y, 2))
    return list(bestp) if bestp else [round(sum(xs) / len(xs), 2), round(sum(ys) / len(ys), 2)]
for m in mixes.values():
    if m.get('geo'): m['lab'] = label_point(m['geo'])
json.dump(mixes, open(OUT + '/regions.json', 'w'), separators=(',', ':'))
print('regions', len(mixes), 'bytes', os.path.getsize(OUT + '/regions.json'))

# ---- ZIPs: centroid + utilities ----
util = collections.defaultdict(list)
for r in csv.DictReader(open(PP + '/zip.csv', encoding='utf-8-sig')):
    util[r['zip'].zfill(5)].append([r['UtilName'].strip(), int(r['eiaid']) if r['eiaid'].isdigit() else 0, r['SUBRGN'], int(r['Predominant Utility'] or 0)])
cent = json.loads(subprocess.check_output(['node', '-e', "const c=require('zipcodes/lib/codes.js').codes;const o={};for(const[z,v] of Object.entries(c)){if(/^\\d{5}$/.test(z)&&v.latitude!=null)o[z]=[+(+v.latitude).toFixed(4),+(+v.longitude).toFixed(4),v.city,v.state]}console.log(JSON.stringify(o))"], cwd=os.path.dirname(os.path.abspath(__file__))))
buckets = collections.defaultdict(dict); nu = 0
for z, c in cent.items():
    us = sorted(util.get(z, []), key=lambda u: -u[3]); nu += bool(us)
    buckets[z[0]][z] = c + [us]
names = {}
for b in buckets.values():
    for z, v in b.items():
        v[4] = [[u[1], u[2], u[3]] for u in v[4] if not names.setdefault(u[1], u[0]) or True]
for d, b in buckets.items(): json.dump(b, open(f'{OUT}/zips/{d}.json', 'w'), separators=(',', ':'))
json.dump(names, open(OUT + '/utilities.json', 'w'), separators=(',', ':'))
print('utilities', len(names), os.path.getsize(OUT + '/utilities.json'))
print('zips', len(cent), 'with utilities', nu)
