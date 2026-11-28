"""Build docs/data/prices.json: residential electricity prices by state (history + last 12 months) and by utility.

Sources (summaries are kept in tools/data/ so the site can be rebuilt without re-downloading):
  * EIA-861M monthly sales/revenue/customers by state, 2010-latest:
      https://www.eia.gov/electricity/data/state/xls/861m/HS861M%202010-.xlsx   -> data/eia861m_state_residential.txt
    line format  ST:price2010,...,price2025|price last 12 months|price 12 months before|kWh per customer per month|$ per customer per month|months
  * NREL "U.S. Electric Utility Companies and Rates: Look-up by Zip Code (2024)" (from EIA-861 2024):
      https://data.openei.org/files/8563/iou_zipcodes_2024.csv and non_iou_zipcodes_2024.csv -> data/nrel_utility_res_rates_2024.txt
    entries  eiaid,ST,bundled residential cents/kWh   (separated by ';')
Usage (from tools/): python3 prices.py [--from-raw raw/HS861M_2010-.xlsx raw/iou_zipcodes_2024.csv raw/non_iou_zipcodes_2024.csv]
"""
import json, os, sys, csv, collections
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, 'data')
YEARS = list(range(2010, 2026)); ASOF = '2026-09'

if '--from-raw' in sys.argv:  # regenerate the summaries from the original downloads
    import openpyxl
    hs, iou, non = sys.argv[sys.argv.index('--from-raw') + 1:][:3]
    wb = openpyxl.load_workbook(hs, read_only=True); S = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0, 0])); rows = []
    for sh in wb.worksheets[:2]:
        for r in sh.iter_rows(min_row=4, values_only=True):
            if r and isinstance(r[0], (int, float)) and isinstance(r[2], str) and len(r[2]) == 2 and r[5]: rows.append(r)
    latest = max(int(r[0]) * 12 + int(r[1]) - 1 for r in rows)
    for r in rows:
        ym = int(r[0]) * 12 + int(r[1]) - 1
        for s in ([r[2]] + ([] if r[2] == 'PR' else ['US'])):
            keys = ['y%d' % int(r[0])] + (['ttm'] if ym > latest - 12 else ['prev'] if ym > latest - 24 else [])
            for k in keys: a = S[s][k]; a[0] += float(r[4] or 0); a[1] += float(r[5] or 0); a[2] += float(r[6] or 0); a[3] += 1
    p = lambda a: '%.1f' % (a[0] / a[1] * 100) if a[1] else ''
    with open(os.path.join(D, 'eia861m_state_residential.txt'), 'w') as f:
        for s in sorted(S):
            t = S[s]['ttm']; n = t[3] if s != 'US' else 12 * len([x for x in S if x not in ('US', 'PR')])
            f.write(f"{s}:{','.join(p(S[s]['y%d' % y]) for y in YEARS)}|{p(t)}|{p(S[s]['prev'])}|{round(t[1] * 1000 / (t[2] / n) / 12)}|{round(t[0] * 1000 / (t[2] / n) / 12)}|{n}\n")
    U = {}
    for fn in (iou, non):
        for r in csv.DictReader(open(fn)):
            if r['service_type'] == 'Bundled' and float(r['res_rate'] or 0) > 0: U[(int(r['eiaid']), r['state'])] = float(r['res_rate']) * 100
    open(os.path.join(D, 'nrel_utility_res_rates_2024.txt'), 'w').write(';'.join(f'{i},{s},{v:.1f}' for (i, s), v in sorted(U.items())))

states = {}
for line in open(os.path.join(D, 'eia861m_state_residential.txt')).read().strip().split('\n'):
    st, rest = line.split(':'); ys, ttm, prev, kwh, bill, n = rest.split('|'); kwh, bill = int(kwh), int(bill)
    if st == 'US' and int(n) > 12: kwh, bill = round(kwh * 12 / int(n)), round(bill * 12 / int(n))  # US row: customers were summed over states
    states[st] = {'y': [float(v) if v else None for v in ys.split(',')], 'ttm': float(ttm), 'prev': float(prev), 'kwh': kwh, 'bill': bill}
util = {}
for e in open(os.path.join(D, 'nrel_utility_res_rates_2024.txt')).read().strip().split(';'):
    i, st, r = e.split(','); util[f'{i}|{st}'] = float(r)
# CPI-U, all items, U.S. city average (BLS series CUUR0000SA0): annual averages, and the average of the months in the
# price window (Oct 2025 - Sep 2026; BLS published no October 2025 index, so 11 months)
CPI = {2010: 218.056, 2011: 224.939, 2012: 229.594, 2013: 232.957, 2014: 236.736, 2015: 237.017, 2016: 240.007, 2017: 245.12,
       2018: 251.107, 2019: 255.657, 2020: 258.811, 2021: 270.97, 2022: 292.655, 2023: 304.702, 2024: 313.689, 2025: 321.943}
CPI_TTM_MONTHS = [324.122, 324.054, 325.252, 326.785, 330.213, 333.02, 335.123, 333.952, 333.918, 334.98, 336.94]
CPI_TTM = round(sum(CPI_TTM_MONTHS) / len(CPI_TTM_MONTHS), 3)
CPI_PREV_MONTHS = [315.664, 315.493, 315.605, 317.671, 319.082, 319.799, 320.795, 321.465, 322.561, 323.048, 323.976, 324.8]  # Oct 2024 - Sep 2025
CPI_PREV = round(sum(CPI_PREV_MONTHS) / 12, 3)
# utilities that merged or changed EIA ids since Power Profiler's ZIP list
ALIAS = {7801: 6452, 20455: 54913, 1461189: 56697, 1031: 14006, 5107: 5109}  # 5107: Detroit's city utility handed its customers to DTE
json.dump({'asof': ASOF, 'ttm': 'Oct 2025 – Sep 2026', 'years': YEARS, 'utilYear': 2024, 'alias': ALIAS, 'states': states, 'util': util,
           'cpi': [CPI[y] for y in YEARS], 'cpiTtm': CPI_TTM, 'cpiPrev': CPI_PREV, 'cpiSource': 'BLS CPI-U all items (CUUR0000SA0)',
           'source': 'EIA-861M (state residential revenue, sales and customers, through Sep 2026); NREL/OpenEI utility rates by ZIP from EIA-861 (2024)'},
          open(os.path.join(HERE, '..', 'docs', 'data', 'prices.json'), 'w'), separators=(',', ':'))
print('states', len(states), 'utility rates', len(util), 'US', states['US']['ttm'], states['US']['kwh'], states['US']['bill'], 'cpi ttm', CPI_TTM)
