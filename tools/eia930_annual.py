"""Download EIA-930 six-month files for one year and sum them into data/eia930_<year>_annual.json (GWh).
Usage (from tools/): python3 eia930_annual.py 2023
The files are ~40-100 MB each; they're streamed and summed line by line."""
import csv, io, json, os, sys, urllib.request, collections
Y = sys.argv[1] if len(sys.argv) > 1 else '2023'
BASE = 'https://www.eia.gov/electricity/gridmonitor/sixMonthFiles/'
FUELS = ['Coal', 'Natural Gas', 'Nuclear', 'All Petroleum Products', 'Hydropower and Pumped Storage', 'Solar', 'Wind', 'Other Fuel Sources', 'Unknown Fuel Sources']
num = lambda s: float(s.replace(',', '')) if s and s.strip() not in ('', '-') else 0.0
def rows(kind, half):
    with urllib.request.urlopen(BASE + f'EIA930_{kind}_{Y}_{half}.csv') as r:
        yield from csv.DictReader(io.TextIOWrapper(r, encoding='utf-8-sig'))
bal = {}; sub = collections.defaultdict(float); ic = {}
for half in ('Jan_Jun', 'Jul_Dec'):
    for r in rows('BALANCE', half):
        b = bal.setdefault(r['Balancing Authority'], {'region': r['Region'], 'hours': 0, 'd': 0, 'g': 0, 't': 0, 'f': [0] * len(FUELS)})
        b['hours'] += 1; b['d'] += num(r['Demand (MW) (Adjusted)']); b['g'] += num(r['Net Generation (MW) (Adjusted)']); b['t'] += num(r['Total Interchange (MW) (Adjusted)'])
        for j, f in enumerate(FUELS): b['f'][j] += num(r[f'Net Generation (MW) from {f} (Adjusted)'])
    for r in rows('SUBREGION', half): sub[r['Balancing Authority'] + '|' + r['Sub-Region']] += num(r['Demand (MW)'])
    for r in rows('INTERCHANGE', half):
        k = r['Balancing Authority'] + '|' + r['Directly Interconnected Balancing Authority']
        o = ic.setdefault(k, [0, r['Region'], r['DIBA_Region']]); o[0] += num(r['Interchange (MW)'])
out = {'source': f'EIA-930 six-month files for {Y}, summed over all hours (GWh). See flows.py.',
       'balance': {k: {'region': b['region'], 'hours': b['hours'], 'demand_gwh': round(b['d'] / 1000), 'gen_gwh': round(b['g'] / 1000), 'ti_gwh': round(b['t'] / 1000), 'fuel_gwh': [round(v / 1000) for v in b['f']]} for k, b in bal.items()},
       'sub': {k: round(v / 1000) for k, v in sub.items()}, 'ic': {k: [round(v[0] / 1000), v[1], v[2]] for k, v in ic.items()}}
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'), exist_ok=True)
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', f'eia930_{Y}_annual.json'), 'w'), separators=(',', ':'))
print('BAs', len(bal), 'zones', len(sub), 'interchange pairs', len(ic))
