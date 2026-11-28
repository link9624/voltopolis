#!/usr/bin/env python3
"""Walk the guided tour on phone and desktop sizes for a few ZIPs.

For every step it checks that the highlighted thing exists and is on screen, that the tour card doesn't cover it,
and saves a screenshot. Then it checks that "Done" puts the app back on its default screen, that the tour doesn't
is offered again for the next ZIP, that "Not now", "Don't ask again" and the About switch work, and that closing it
partway restores the view.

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
    also: JSON.parse(q('#tourDim').dataset.also || '[]'), mixTab: !q('#tabMix').hidden, sources: !q('#sources').hidden,
    zread: q('#zread').textContent, rv: q('#rvBtn').classList.contains('on'), sel: !!q('.plant.sel'),
    sheet: q('#side').classList.contains('open'), scope: (q('#scope .btn.on') || {}).dataset?.s, off: localStorage.getItem('vp-tour-off') }; }"""

def overlap(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0]); h = min(a[3], b[3]) - max(a[1], b[1]); return max(0, w) * max(0, h)

def start(b, opts, z, port, toured=False):
    pg = b.new_page(**opts); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    if toured: pg.add_init_script("localStorage.setItem('vp-tour-off', '1')")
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
                    pg.click('#tourNext'); steps = []; notes = []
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
                                if st['also']:
                                    tot = sum((a[2] - a[0]) * (a[3] - a[1]) for a in st['also']) or 1; cov = sum(overlap(a, c) for a in st['also']) / tot
                                    notes.append(f'{st["title"]}: covers {cov:.0%} of context')
                                    if cov > 0.5: fails.append(f'{tag}: step "{st["title"]}" card covers {cov:.0%} of what it is about')
                            if st['card'][3] > st['vh'] + 1 or st['card'][1] < 0: fails.append(f'{tag}: step "{st["title"]}" card is off screen')
                        if k == 3:  # hide / show the card
                            pg.click('#tourMin'); pg.wait_for_timeout(250); hid = pg.evaluate("document.querySelector('#tourCard').classList.contains('min')")
                            pg.click('#tourMin'); pg.wait_for_timeout(250); back = not pg.evaluate("document.querySelector('#tourCard').classList.contains('min')")
                            if not (hid and back): fails.append(f'{tag}: Hide/Show on the tour card did not work')
                        if last: break
                        pg.click('#tourNext')
                    if size == 'phone' and z == ZIPS[0]:  # the last step's sources button
                        pg.click('#tourExtra .btn'); pg.wait_for_timeout(500); sv = pg.evaluate(STATE_JS)
                        if not sv['sources'] or sv['tour']: fails.append(f'{tag}: "Learn more about the sources" did not open the sources')
                        pg.click('#sources .x'); pg.wait_for_timeout(300)
                    else:
                        pg.click('#tourNext')
                    pg.wait_for_timeout(600); end = pg.evaluate(STATE_JS)
                    if not end['mixTab']: fails.append(f'{tag}: did not return to the "Where it comes from" tab')
                    if end['tour']: fails.append(f'{tag}: tour still open after Done')
                    if end['rv'] or end['sel'] or (size == 'phone' and end['sheet']) or end['scope'] != before['scope'] or end['zread'] != before['zread']:
                        fails.append(f'{tag}: not back to the default screen: {json.dumps({k: end[k] for k in ("rv", "sel", "sheet", "scope", "zread")})} vs {before["scope"]}/{before["zread"]}')
                    if end['off'] == '1': fails.append(f'{tag}: finishing the tour turned off the offer')
                    pg.reload(); pg.wait_for_timeout(3600)
                    if not pg.evaluate(STATE_JS)['tour']: fails.append(f'{tag}: the tour was not offered again after re-entering the ZIP')
                    if errs: fails.append(f'{tag}: page errors {errs[:2]}')
                    report.append({'zip': z, 'size': size, 'steps': steps, 'notes': notes}); print(tag, '·', ' → '.join(steps)); print('   ', '; '.join(notes))
                    ctx.close()
                # "Not now", "Don't ask again", the About switch, a second ZIP, and closing partway, once per size
                ctx = b.new_context(**opts); pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{port}/#{ZIPS[0]}'); pg.wait_for_timeout(2400)
                if pg.is_visible('#picker'): pg.click('#pickUnsure'); pg.wait_for_timeout(300)
                pg.wait_for_timeout(1400); s0 = pg.evaluate(STATE_JS)
                if not s0['tour']: fails.append(f'{size}: tour not offered on first ZIP')
                pg.click('#tourBack'); pg.wait_for_timeout(400); s1 = pg.evaluate(STATE_JS)
                if s1['tour'] or s1['off'] == '1': fails.append(f'{size}: "Not now" did not just close the offer')
                pg.evaluate("location.hash = '#20120'"); pg.wait_for_timeout(2600)
                if pg.is_visible('#picker'): pg.click('#pickUnsure'); pg.wait_for_timeout(300)
                pg.wait_for_timeout(1400)
                if not pg.evaluate(STATE_JS)['tour']: fails.append(f'{size}: entering a second ZIP did not offer the tour')
                pg.check('#tourOff'); pg.click('#tourBack'); pg.wait_for_timeout(400)
                if pg.evaluate(STATE_JS)['off'] != '1': fails.append(f'{size}: "Don\'t ask again" was not saved')
                pg.evaluate("location.hash = '#13760'"); pg.wait_for_timeout(3800)
                if pg.evaluate(STATE_JS)['tour']: fails.append(f'{size}: tour offered after "Don\'t ask again"')
                pg.evaluate("document.querySelector('[data-about]').click()"); pg.wait_for_timeout(300)
                if pg.evaluate("document.querySelector('#tourAsk').checked"): fails.append(f'{size}: About switch does not show the offer is off')
                pg.evaluate("document.querySelector('#tourAsk').click()"); pg.evaluate("document.querySelector('#about').hidden = true")
                pg.reload(); pg.wait_for_timeout(3800)
                if not pg.evaluate(STATE_JS)['tour']: fails.append(f'{size}: About switch did not turn the offer back on')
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
