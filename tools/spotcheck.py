"""Spot-check Voltopolis across the country in a real browser (desktop and phone sizes).

For each ZIP it opens the app, then checks:
  * no JavaScript errors
  * the map draws plants and the YOU marker
  * your region's fuel mix adds up to ~100%
  * plant name tags and map labels don't overlap each other
  * the cost tab shows a believable price and bill
  * zooming all the way out reaches the region view with region labels
Screenshots of the map and both tabs go to tools/out/spotcheck/, plus a contact sheet (sheet_desktop.png, sheet_phone.png).

Usage (from tools/):  pip install playwright pillow && python3 -m playwright install chromium
                      python3 spotcheck.py [ZIP ...]          (defaults to the list below)
Exit code 1 if any check fails.
"""
import json, os, subprocess, sys, time, socket
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__)); DOCS = os.path.join(HERE, '..', 'docs'); OUT = os.path.join(HERE, 'out', 'spotcheck')
ZIPS = {  # one or more per grid region, plus the edge cases
    '20120': 'Centreville VA (Virginia & Carolinas)', '10001': 'New York NY (NYC)', '13760': 'Endicott NY (upstate, muni not in EPA list)',
    '02108': 'Boston MA (New England)', '33101': 'Miami FL', '30303': 'Atlanta GA', '37203': 'Nashville TN', '60601': 'Chicago IL',
    '48226': 'Detroit MI', '55401': 'Minneapolis MN', '70112': 'New Orleans LA', '77002': 'Houston TX (retail choice, no utility price)',
    '73102': 'Oklahoma City OK', '66101': 'Kansas City KS', '80202': 'Denver CO', '85004': 'Phoenix AZ', '94103': 'San Francisco CA',
    '98101': 'Seattle WA', '16601': 'Altoona PA (no utility price)', '99501': 'Anchorage AK', '96813': 'Honolulu HI', '00901': 'San Juan PR'}
SIZES = {'desktop': dict(viewport={'width': 1280, 'height': 800}), 'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)}

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

CHECK_JS = """() => {
  const R = r => r.getBoundingClientRect(), vis = e => { const r = R(e); return r.width > 0 && r.height > 0; };
  const tags = [...document.querySelectorAll('#tags .tag, #lbls .lbl')].filter(vis).map(e => [e.textContent, R(e)]);
  let overlaps = []; for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) { const a = tags[i][1], b = tags[j][1];
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 3 && oy > 3) overlaps.push(tags[i][0] + ' / ' + tags[j][0]); }
  const pct = [...document.querySelectorAll('#mixRows .pct')].map(e => e.textContent.replace('%', '').replace('<1', '0.5')).map(Number);
  return { plants: document.querySelectorAll('#sprites .plant').length, you: !!document.querySelector('#tags .you'), mixSum: pct.reduce((a, b) => a + b, 0),
    overlaps, zoom: document.querySelector('#zread').textContent, region: document.querySelector('#utilBox') ? document.querySelector('#utilBox').innerText.replace(/\\n/g, ' | ') : '' };
}"""

def main():
    zips = sys.argv[1:] or list(ZIPS)
    os.makedirs(OUT, exist_ok=True); port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port)], cwd=DOCS, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    report, fails = [], 0
    try:
        with sync_playwright() as p:
            exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
            b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
            for size, opts in SIZES.items():
                for z in zips:
                    pg = b.new_page(**opts); errs = []
                    pg.add_init_script("try { localStorage.setItem('vp-tour-off', '1') } catch (e) {}")  # the tour has its own check (tourcheck.py)
                    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
                    pg.goto(f'http://127.0.0.1:{port}/#{z}'); pg.wait_for_timeout(2600)
                    if pg.is_visible('#picker'): pg.click('#pickUnsure'); pg.wait_for_timeout(300)
                    r = pg.evaluate(CHECK_JS); pg.screenshot(path=f'{OUT}/{z}_{size}_map.png')
                    if size == 'phone': pg.click('#mixStrip'); pg.wait_for_timeout(300)
                    pg.click('#tabBtnCost'); pg.wait_for_timeout(300)
                    cost = pg.evaluate("() => { const t = document.querySelector('#tabCost').innerText, m = t.match(/\\$(\\d[\\d,]*)/), c = t.match(/at ([\\d.]+)¢/); return { bill: m ? +m[1].replace(',', '') : null, cents: c ? +c[1] : null, fallback: !!document.querySelector('.fbnote') }; }")
                    pg.screenshot(path=f'{OUT}/{z}_{size}_cost.png'); pg.click('#tabBtnMix')
                    if size == 'phone': pg.click('[data-close="sheet"] >> nth=0')
                    for _ in range(9): pg.click('#zout'); pg.wait_for_timeout(120)
                    pg.wait_for_timeout(400); rv = pg.evaluate("() => ({ rlbl: document.querySelectorAll('.rlbl').length, zoom: document.querySelector('#zread').textContent })")
                    pg.screenshot(path=f'{OUT}/{z}_{size}_regions.png')
                    problems = []
                    if errs: problems.append('JS errors: ' + '; '.join(errs[:3]))
                    if r['plants'] < 1: problems.append('no plants drawn')
                    if not r['you']: problems.append('no YOU marker')
                    if not 97 <= r['mixSum'] <= 103: problems.append(f"mix adds to {r['mixSum']}%")
                    if r['overlaps']: problems.append(f"{len(r['overlaps'])} overlapping labels: " + '; '.join(r['overlaps'][:3]))
                    if not cost['bill'] or not (20 <= cost['bill'] <= 600): problems.append(f"odd bill {cost['bill']}")
                    if not cost['cents'] or not (5 <= cost['cents'] <= 60): problems.append(f"odd price {cost['cents']}")
                    if rv['rlbl'] < 1: problems.append('region view has no labels')
                    fails += bool(problems)
                    report.append({'zip': z, 'place': ZIPS.get(z, ''), 'size': size, 'ok': not problems, 'problems': problems, **r, 'overlaps': len(r['overlaps']), **cost, 'regionLabels': rv['rlbl']})
                    print(('OK  ' if not problems else 'FAIL') + f" {size:7} {z} {ZIPS.get(z, '')[:38]:38} plants {r['plants']:3}  mix {r['mixSum']:5.1f}%  bill ${cost['bill']} at {cost['cents']}¢{' (state avg)' if cost['fallback'] else ''}" + ('' if not problems else '  <- ' + ' | '.join(problems)))
                    pg.close()
            b.close()
    finally:
        srv.terminate()
    json.dump(report, open(f'{OUT}/report.json', 'w'), indent=1)
    try:  # contact sheets for a quick visual review
        from PIL import Image
        for size in SIZES:
            ims = [Image.open(f'{OUT}/{z}_{size}_map.png') for z in zips]; w = 320 if size == 'desktop' else 160; ims = [im.resize((w, int(im.height * w / im.width))) for im in ims]
            cols = 4 if size == 'desktop' else 6; rows = (len(ims) + cols - 1) // cols; sh = Image.new('RGB', (cols * w, rows * ims[0].height), 'white')
            for k, im in enumerate(ims): sh.paste(im, ((k % cols) * w, (k // cols) * ims[0].height))
            sh.save(f'{OUT}/sheet_{size}.png')
    except Exception as e: print('contact sheet skipped:', e)
    print(f"\n{len(report) - fails}/{len(report)} passed. Screenshots and report.json in {OUT}")
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
