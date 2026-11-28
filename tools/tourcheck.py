#!/usr/bin/env python3
"""Walk the guided tour on phone and desktop sizes for a few ZIPs.

For every step it checks that the highlighted thing exists and is on screen, that the tour card doesn't cover it,
and saves a screenshot. Then it checks that "Done" puts the app back on its default screen, that the tour doesn't
come back on reload, that "I've been here before" skips it, and that closing it partway restores the view.

    python3 tools/tourcheck.py              # default ZIPs
    python3 tools/tourcheck.py 13760 96813  # specific ZIPs
Screenshots go to tools/out/tourcheck/.
"""
import os, sys, json, time, subprocess
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__)); DOCS = os.path.join(ROOT, '..', 'docs'); OUT = os.path.join(ROOT, 'out', 'tourcheck')
ZIPS = sys.argv[1:] or ['13760', '20120', '77002', '96813', '94103']
SIZES = {'phone': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True),
         'desktop': dict(viewport={'width': 1366, 'height': 860})}
STATE_JS = """() => { const q = s => document.querySelector(s), hl = q('#tourHL'), card = q('#tourCard');
  const r = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  return { tour: !q('#tour').hidden, step: q('#tourStep').textContent, title: q('#tourTitle').textContent, text: q('#tourText').textContent,
    hl: hl.classList.contains('none') ? null : r(hl), card: r(card), vw: innerWidth, vh: innerHeight,
    zread: q('#zread').textContent, rv: q('#rvBtn').classList.contains('on'), sel: !!q('.plant.sel'),
    sheet: q('#side').classList.contains('open'), scope: (q('#scope .btn.on') || {}).dataset?.s, toured: localStorage.getItem('vp-toured') }; }"""

def overlap(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0]); h = min(a[3], b[3]) - max(a[1], b[1]); return max(0, w) * max(0, h)

def start(b, opts, z, port, toured=False):
    pg = b.new_page(**opts); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    if toured: pg.add_init_script("localStorage.setItem('vp-toured', '1')")
    pg.goto(f'http://127.0.0.1:{port}/#{z}'); pg.wait_for_timeout(2400)
    if pg.is_visible('#picker'): pg.click('#pickUnsure'); pg.wait_for_timeout(300)
    pg.wait_for_timeout(1400)
    return pg, errs

def main():
    os.makedirs(OUT, exist_ok=True); port = 8790
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port)], cwd=DOCS, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(0.8)
    fails, report = [], []
    try:
        with sync_playwright() as p:
            exe = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
            b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
            for size, opts in SIZES.items():
                for z in ZIPS:
                    tag = f'{z} {size}'
                    ctx = b.new_context(**opts); pg = ctx.new_page(); errs = []
                    pg.on('pageerror', lambda e: errs.append(str(e)))
                    pg.goto(f'http://127.0.0.1:{port}/#{z}'); pg.wait_for_timeout(2400)
                    if pg.is_visible('#picker'): pg.click('#pickUnsure'); pg.wait_for_timeout(300)
                    pg.wait_for_timeout(1400)
                    before = pg.evaluate(STATE_JS)
                    if not before['tour'] or 'Welcome' not in before['title']: fails.append(f'{tag}: welcome card did not appear'); ctx.close(); continue
                    pg.screenshot(path=f'{OUT}/{z}_{size}_00.png')
                    pg.click('#tourNext'); steps = []
                    for k in range(1, 15):
                        pg.wait_for_timeout(900); st = pg.evaluate(STATE_JS)
                        steps.append(st['title']); pg.screenshot(path=f'{OUT}/{z}_{size}_{k:02d}.png')
                        last = pg.evaluate("document.querySelector('#tourNext').textContent") == 'Done'
                        if not last:
                            if not st['hl']: fails.append(f'{tag}: step "{st["title"]}" has nothing highlighted')
                            else:
                                h, c = st['hl'], st['card']
                                if h[2] - h[0] < 8 or h[3] - h[1] < 8: fails.append(f'{tag}: step "{st["title"]}" highlight is tiny {h}')
                                ov = overlap(h, c) / max(1, (h[2] - h[0]) * (h[3] - h[1]))
                                if ov > 0.25: fails.append(f'{tag}: step "{st["title"]}" card covers {ov:.0%} of the highlight')
                            if st['card'][3] > st['vh'] + 1 or st['card'][1] < 0: fails.append(f'{tag}: step "{st["title"]}" card is off screen')
                        if last: break
                        pg.click('#tourNext')
                    pg.click('#tourNext'); pg.wait_for_timeout(600); end = pg.evaluate(STATE_JS)
                    if end['tour']: fails.append(f'{tag}: tour still open after Done')
                    if end['rv'] or end['sel'] or (size == 'phone' and end['sheet']) or end['scope'] != before['scope'] or end['zread'] != before['zread']:
                        fails.append(f'{tag}: not back to the default screen: {json.dumps({k: end[k] for k in ("rv", "sel", "sheet", "scope", "zread")})} vs {before["scope"]}/{before["zread"]}')
                    if end['toured'] != '1': fails.append(f'{tag}: tour not remembered')
                    pg.reload(); pg.wait_for_timeout(3200)
                    if pg.evaluate(STATE_JS)['tour']: fails.append(f'{tag}: tour came back after reload')
                    if errs: fails.append(f'{tag}: page errors {errs[:2]}')
                    report.append({'zip': z, 'size': size, 'steps': steps}); print(tag, '·', ' → '.join(steps))
                    ctx.close()
                # bypass and skip-partway, once per size
                ctx = b.new_context(**opts); pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{port}/#{ZIPS[0]}'); pg.wait_for_timeout(2400)
                if pg.is_visible('#picker'): pg.click('#pickUnsure'); pg.wait_for_timeout(300)
                pg.wait_for_timeout(1400); s0 = pg.evaluate(STATE_JS)
                pg.click('#tourBack'); pg.wait_for_timeout(400); s1 = pg.evaluate(STATE_JS)
                if s1['tour'] or s1['toured'] != '1': fails.append(f'{size}: "I\'ve been here before" did not skip the tour')
                pg.evaluate("localStorage.removeItem('vp-toured')"); pg.reload(); pg.wait_for_timeout(3800)
                for _ in range(4): pg.click('#tourNext'); pg.wait_for_timeout(900)
                pg.click('#tourX'); pg.wait_for_timeout(600); s2 = pg.evaluate(STATE_JS)
                if s2['tour'] or s2['rv'] or s2['sel'] or s2['zread'] != s0['zread']: fails.append(f'{size}: closing partway did not restore the view {s2["zread"]} vs {s0["zread"]}')
                ctx.close()
            b.close()
    finally:
        srv.terminate()
    with open(os.path.join(OUT, 'report.json'), 'w') as f: json.dump({'runs': report, 'fails': fails}, f, indent=1)
    print('\n'.join(fails) if fails else f'All tour checks passed ({len(report)} runs). Screenshots in {OUT}')
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
