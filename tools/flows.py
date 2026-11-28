"""Estimate how much electricity each eGRID subregion imported from (or exported to) its neighbors in 2023.

Method (first-order, annual):
  * Consumption of a region = EIA-930 demand of the balancing authorities (BAs) in it. The four BAs that span
    several regions (PJM, MISO, SPP, NYISO) are split by their EIA-930 load zones.
  * Generation of a region = EIA-930 net generation of its BAs; a multi-region BA's generation is split by where
    its plants sit (eGRID2023 plant BA code + subregion).
  * Net imports = consumption - generation. Flows between BAs in different regions (EIA-930 interchange, the two
    sides' reports averaged) say where imports come from. Flows inside a multi-region BA aren't reported, so any
    remaining gap is assigned to the other parts of that BA that had a surplus (e.g. "elsewhere in PJM").
Inputs: data/eia930_2023_annual.json (from eia930_annual.py), the eGRID2023 workbook, ../docs/data/regions.json
Output: ../docs/data/flows.json
Usage (from tools/): python3 flows.py [raw/egrid2023_data_rev2.xlsx]
"""
import json, sys, os, collections
import openpyxl
HERE = os.path.dirname(os.path.abspath(__file__))
XLSX = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw', 'egrid2023_data_rev2.xlsx')
E = json.load(open(os.path.join(HERE, 'data', 'eia930_2023_annual.json')))
REG = json.load(open(os.path.join(HERE, '..', 'docs', 'data', 'regions.json')))

# ---- where each BA's plants are (eGRID2023) ----
wb = openpyxl.load_workbook(XLSX, read_only=True)
it = wb['PLNT23'].iter_rows(values_only=True); next(it); hdr = next(it); ix = {c: i for i, c in enumerate(hdr) if c}
gam = collections.defaultdict(lambda: collections.defaultdict(float)); gst = collections.defaultdict(float)
for r in it:
    ba, sr, st = r[ix['BACODE']], r[ix['SUBRGN']], r[ix['PSTATABB']]
    try: g = float(r[ix['PLNGENAN']] or 0)
    except Exception: g = 0
    if ba and sr and g > 0: gam[ba][sr] += g; gst[(ba, sr, st)] += g
def zone_split(ba, parts):  # split a load zone between regions by where that BA's plants in the zone's states sit
    w = {R: sum(gst[(ba, R, st)] for st in sts) for R, sts in parts.items()}; t = sum(w.values()); return {R: v / t for R, v in w.items()}
def gshare(ba):
    t = sum(gam[ba].values()); return {k: v / t for k, v in gam[ba].items()} if t else {}

FOREIGN = {'BCHA': 'CAN', 'HQT': 'CAN', 'IESO': 'CAN', 'MHEB': 'CAN', 'NBSO': 'CAN', 'AESO': 'CAN', 'SPC': 'CAN', 'CEN': 'MEX'}
HUBS = {'PJM', 'MISO', 'SWPP', 'NYIS'}
ZONES = {
  'PJM': {**{z: 'RFCE' for z in ['AE', 'BC', 'DPL', 'JC', 'ME', 'PE', 'PEP', 'PL', 'PN', 'PS']}, 'RECO': 'NYUP',
          **{z: 'RFCW' for z in ['AEP', 'AP', 'ATSI', 'CE', 'DAY', 'DEOK', 'DUQ']}, 'DOM': 'SRVC', 'EKPC': 'SRTV'},
  'NYIS': {**{'ZON' + c: 'NYUP' for c in 'ABCDEFGH'}, 'ZONI': 'NYCW', 'ZONJ': 'NYCW', 'ZONK': 'NYLI'},
  'SWPP': {**{z: 'SPSO' for z in ['CSWS', 'GRDA', 'OKGE', 'SPS', 'WFEC']}, **{z: 'SPNO' for z in ['EDE', 'INDN', 'KACY', 'KCPL', 'MPS', 'SECI', 'SPRM', 'WR']},
           **{z: 'MROW' for z in ['LES', 'NPPD', 'OPPD', 'WAUE']}},
  # MISO local resource zones; 0027 (zones 2+7: Wisconsin/Michigan) and 0035 (zones 3+5: Iowa/Missouri) span regions
  'MISO': {'0001': 'MROW', '0004': 'SRMW', '0006': 'RFCW', '8910': 'SRMV',
           '0027': zone_split('MISO', {'MROE': ['WI', 'MI'], 'RFCW': ['WI', 'MI'], 'RFCM': ['MI']}),  # zones 2+7
           '0035': zone_split('MISO', {'MROW': ['IA'], 'SRMW': ['MO']})},                          # zones 3+5
}
print('MISO zone splits', {z: {k: round(v, 3) for k, v in ZONES['MISO'][z].items()} for z in ('0027', '0035')})
# which part of a multi-region BA meets each neighbor
BORDER = {
  'PJM': {'CPLE': 'SRVC', 'DUK': 'SRVC', 'CPLW': 'RFCW', 'LGEE': 'RFCW', 'MISO': 'RFCW', 'NYIS': 'RFCE', 'TVA': 'RFCW'},
  'MISO': {'AECI': 'SRMW', 'IESO': 'RFCM', 'LGEE': 'RFCW', 'MHEB': 'MROW', 'PJM': 'RFCW', 'SOCO': 'SRMV', 'SPA': 'SRMV', 'SWPP': 'MROW', 'TVA': 'SRMV'},
  'SWPP': {'AECI': 'SPNO', 'EPE': 'SPSO', 'ERCO': 'SPSO', 'MISO': 'MROW', 'PNM': 'SPSO', 'PSCO': 'SPSO', 'SPA': 'SPSO', 'SPC': 'MROW', 'WACM': 'MROW', 'WAUW': 'MROW'},
  'NYIS': {'HQT': 'NYUP', 'IESO': 'NYUP', 'ISNE': 'NYUP', 'PJM': 'NYUP'},
}
FIXED = {'HST': 'FRCC'}  # load-only BAs with no plants in eGRID
def home(ba):  # single-region BA -> its region (where most of its plants are)
    if ba in FOREIGN: return FOREIGN[ba]
    if ba in FIXED: return FIXED[ba]
    s = gshare(ba); return max(s, key=s.get) if s else None

B = E['balance']; use = collections.defaultdict(float); gen = collections.defaultdict(float); hubload = collections.defaultdict(lambda: collections.defaultdict(float))
for ba, b in B.items():
    if ba in HUBS:
        for key, d in E['sub'].items():
            h, z = key.split('|')
            if h != ba: continue
            tgt = ZONES[ba][z]
            for R, f in (tgt.items() if isinstance(tgt, dict) else [(tgt, 1)]): use[R] += d * f; hubload[R][ba] += d * f
        zsum = sum(v for k, v in E['sub'].items() if k.startswith(ba + '|'))
        scale = b['demand_gwh'] / zsum  # zones don't add up exactly to the BA total
        for R in list(use):
            if ba in hubload[R]: add = hubload[R][ba] * (scale - 1); use[R] += add; hubload[R][ba] += add
        for R, f in gshare(ba).items(): gen[R] += b['gen_gwh'] * f
    else:
        R = home(ba)
        if R: use[R] += b['demand_gwh']; gen[R] += b['gen_gwh']

# interchange between BAs, averaged over both sides' reports, mapped to region pairs
IC = E['ic']; flow = collections.defaultdict(float); skipped = []
pairs = {tuple(sorted(k.split('|'))) for k in IC}
for a, b in pairs:
    vab, vba = IC.get(f'{a}|{b}'), IC.get(f'{b}|{a}')
    f = (vab[0] - vba[0]) / 2 if vab and vba else (vab[0] if vab else -vba[0])
    ra = BORDER[a].get(b) if a in HUBS else home(a); rb = BORDER[b].get(a) if b in HUBS else home(b)
    if not ra or not rb: skipped.append((a, b, f)); continue
    if ra != rb: flow[(ra, rb)] += f
net = collections.defaultdict(lambda: collections.defaultdict(float))  # net[R][S] = net inflow into R from S
for (ra, rb), f in flow.items(): net[rb][ra] += f; net[ra][rb] -= f

regions = [R for R in REG if R in use]
resid = {R: (use[R] - gen[R]) - sum(net[R].values()) for R in regions}
# residuals inside multi-region BAs = unreported internal flows; match deficits to surpluses within the same BA,
# favoring nearby surpluses (weight = surplus / distance^2 between region label points)
import math
def dist(R, S):
    (x1, y1), (x2, y2) = REG[R]['lab'], REG[S]['lab']; return max(150, math.hypot((x1 - x2) * 53, (y1 - y2) * 69))
hubs_load = {R: {H for H, v in hubload[R].items() if v > 0} for R in regions}
hubs_gen = {R: {H for H in HUBS if gam[H].get(R, 0) > 1e6} for R in regions}  # >1 TWh of that BA's plants sit in R
left = {R: -resid[R] for R in regions if resid[R] < 0 and hubs_gen[R]}
for R in sorted([R for R in regions if resid[R] > 0 and hubs_load[R]], key=lambda R: -resid[R]):
    w = {S: left[S] / dist(R, S) ** 2 for S in left if left[S] > 0 and hubs_gen[S] & hubs_load[R] and dist(R, S) < 700}; tw = sum(w.values())
    if not tw: continue
    want = min(resid[R], sum(left[S] for S in w))
    for S, v in w.items():
        x = min(left[S], want * v / tw); net[R][S] += x; net[S][R] -= x; left[S] -= x
for R in regions: resid[R] = (use[R] - gen[R]) - sum(net[R].values())

out = {}
for R in regions:
    imp = {S: v for S, v in net[R].items() if v > 0}; exp = {S: -v for S, v in net[R].items() if v < 0}
    C, G = use[R], gen[R]  # regions outside the big markets: measured flows only (any small gap is reporting noise)
    P, X = sum(imp.values()), sum(exp.values())
    out[R] = {'use': round(C / 1000, 1), 'made': round(G / 1000, 1), 'imp': round(P / C, 4) if C else 0, 'exp': round(X / G, 4) if G else 0,
              'from': [[S, round(v / C, 4)] for S, v in sorted(imp.items(), key=lambda x: -x[1]) if v / C >= 0.002],
              'to': [[S, round(v / G, 4)] for S, v in sorted(exp.items(), key=lambda x: -x[1]) if v / G >= 0.002]}
for R in REG:
    if R not in out: out[R] = {'island': True}  # Alaska, Hawaii, Puerto Rico: not connected to the mainland grid
json.dump({'year': 2023, 'source': 'EIA-930 hourly grid data (2023, demand/generation/interchange) + EPA eGRID2023 plant locations; estimate by Voltopolis (tools/flows.py)', 'regions': out},
          open(os.path.join(HERE, '..', 'docs', 'data', 'flows.json'), 'w'), separators=(',', ':'))
for R in regions:
    o = out[R]; print(f"{R:5} use {o['use']:6} made {o['made']:6} imp {o['imp']*100:5.1f}% exp {o['exp']*100:5.1f}%  from {[(s, round(v*100,1)) for s, v in o['from']]}  resid {resid[R]/1000:6.1f}")
print('skipped', skipped)
