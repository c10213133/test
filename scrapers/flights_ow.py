# Domestic one-way fares from Google Flights (replaces CK2/OW).
# Reads work/flight_batches.json (pages + wanted departure times).
# Output argv[1]: {"flights": {"FROM|TO|DATE|HH:MM": price}, "all": {"FROM|TO|DATE": [rows]}, "notes": [...]}
import sys, os, re, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common, gf
from playwright.sync_api import sync_playwright


def pages():
    B = json.load(open(common.LB + '/work/flight_batches.json'))
    out = []
    for batch in B:
        for a in batch:
            if a['name'] == 'javascript_tool':
                m = re.search(r"CK2\)\('(\w+)','(\w+)','([\d-]+)',(\[.*?\])\)", a['input']['text'])
                if m:
                    out.append((m[1], m[2], m[3], json.loads(m[4])))
    # boarding-day (and day-before) pages for every boat, so select_dom can move outbound flights
    M = common.LB + '/build/model_before.json'
    if os.path.exists(M):
        import datetime as D
        have = {(f, t, d) for f, t, d, _ in out}
        MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        for _t, T in json.load(open(M)).items():
            if _t not in common.KEEP_TABS: continue
            for b in T['boats'].values():
                m = re.match(r'(\w{3}) (\d+)', b.get('board') or '')
                if not m: continue
                mo = MON.index(m[1]) + 1; bd = D.date(2026 if mo >= 11 else 2027, mo, int(m[2]))
                for d in (bd, bd - D.timedelta(days=1)):
                    k = ('BKK', 'HKT', str(d))
                    if k not in have: have.add(k); out.append(k + ([],))
                # return days: disembark day .. international departure day
                m = re.match(r'(\w{3}) (\d+)', b.get('off') or '')
                if not m: continue
                mo = MON.index(m[1]) + 1; od = D.date(2026 if mo >= 11 else 2027, mo, int(m[2]))
                end = D.date.fromisoformat(T['intl'][1][4])
                d = od
                while d <= end:
                    k = ('HKT', 'BKK', str(d))
                    if k not in have: have.add(k); out.append(k + ([],))
                    d += D.timedelta(days=1)
    # also every tracked boat (incl. currently removed ones, so a reopened boat has flight data)
    import datetime as D
    have = {(f, t, d) for f, t, d, _ in out}
    for tab, name, slug, start, end, cab in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cabl.json'))):
        if tab not in common.KEEP_TABS: continue
        s0, e0 = D.date.fromisoformat(start), D.date.fromisoformat(end)
        ks = [('BKK', 'HKT', str(s0)), ('BKK', 'HKT', str(s0 - D.timedelta(days=1)))]
        ks += [('HKT', 'BKK', str(e0 + D.timedelta(days=i))) for i in range(0, 3)]
        for k in ks:
            if k not in have: have.add(k); out.append(k + ([],))
    return out


def url(f, t, d):
    return f'https://www.google.com/travel/flights?q=Flights%20from%20{f}%20to%20{t}%20on%20{d}%20one%20way&curr=TWD&hl=zh-TW&gl=TW'


def main(outf):
    fl, allr, notes = {}, {}, []
    todo = pages()
    with sync_playwright() as p:
      for attempt in range(2):
        if attempt:
            if not failed: break
            time.sleep(30); todo = failed
        failed = []
        b, c = common.new_context(p); pg = c.new_page()
        for f, t, d, deps in todo:
            try:
                rows = gf.load(pg, url(f, t, d), expect=(int(d[5:7]), int(d[8:10]), gf.AIRPORT[f], gf.AIRPORT[t]))
            except Exception as ex:
                failed.append((f, t, d, deps))
                if attempt: notes.append(f'{f}|{t}|{d}: ERROR {ex}')
                continue
            y, mo, dd = map(int, d.split('-'))
            rows = [r for r in rows if r['direct'] and not r['rt'] and r['dmon'] == mo and r['dday'] == dd
                    and gf.AIRPORT[f] in r['dap'] and gf.AIRPORT[t] in r['aap']]
            if not rows:
                failed.append((f, t, d, deps))
                if attempt: notes.append(f'{f}|{t}|{d}: no matching rows')
                continue
            best = {}
            for r in rows:
                k = (r['dep'], r['air'])
                if k not in best or r['price'] < best[k]['price']:
                    best[k] = r
            allr[f'{f}|{t}|{d}'] = sorted(({'dep': r['dep'], 'arr': r['arr'], 'air': r['air'], 'air_en': gf.AIR_EN.get(r['air'], r['air']),
                                            'price': r['price']} for r in best.values()), key=lambda x: x['dep'])
            for dep in deps:
                ps = [r['price'] for r in rows if r['dep'] == dep]
                if ps:
                    fl[f'{f}|{t}|{d}|{dep}'] = min(ps)
                else:
                    notes.append(f'{f}|{t}|{d}|{dep}: flight not listed')
            print(f, t, d, deps, [fl.get(f'{f}|{t}|{d}|{x}') for x in deps], len(rows), 'rows')
            time.sleep(2)
        b.close()
    json.dump({'flights': fl, 'all': allr, 'notes': notes}, open(outf, 'w'), ensure_ascii=False, indent=1)
    for n in notes: print('NOTE', n)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else common.LB + '/build/ow.json')
