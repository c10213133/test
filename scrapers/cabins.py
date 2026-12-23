# Cabin availability/price from liveaboard.com (replaces CABL/CABRUN).
# Output: {"tab|boat": [price_per_person_TWD, "FULL"|"N"|"avail"|"NOTFOUND"]} -> argv[1]
import sys, os, re, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
CABL = [r for r in json.load(open(os.path.join(HERE, 'cabl.json'))) if r[0] in common.KEEP_TABS]
OLD = json.load(open(common.LB + '/work/updates.json')).get('cabins', {})
CACHE_F = os.path.join(HERE, 'tourid_cache.json')
CACHE = json.load(open(CACHE_F)) if os.path.exists(CACHE_F) else {}
MON = {'JAN': 1, 'FEB': 2, 'MAR': 3, 'NOV': 11, 'DEC': 12}
MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
DEPJS = '''()=>[...document.querySelectorAll('a[href*="BookingStep1"][title="Select Cabin"]')].map(a=>{let r=a;for(let i=0;i<6&&r;i++){r=r.parentElement;if(/\\b\\d\\d (JAN|FEB|MAR|NOV|DEC)\\b/.test(r.innerText.replace(/\\s+/g,' ')))break}return [a.getAttribute('href'),r?r.innerText.replace(/\\s+/g,' '):'']})'''


def ddmmm(iso):
    y, m, d = iso.split('-'); return f'{d} {MONS[int(m) - 1]} {y}'


def departures(pg, slug):
    pg.goto('https://www.liveaboard.com/diving/thailand/' + slug, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_timeout(2500)
    out = {}
    for m in ['12/2026', '1/2027']:
        sel = pg.locator(f'select:has(option[value="{m}"])').first
        if not sel.count():
            continue
        sel.select_option(m); pg.wait_for_timeout(3000)
        for h, t in pg.evaluate(DEPJS):
            mm = re.search(r'\b(\d\d) (JAN|FEB|MAR|NOV|DEC)\b', t)
            if mm:
                y = '2026' if MON[mm[2]] >= 11 else '2027'
                out.setdefault(f'{y}-{MON[mm[2]]:02d}-{mm[1]}', []).append(h)
    return out


def cabins(pg, href):
    pg.goto('https://www.liveaboard.com' + href, wait_until='domcontentloaded', timeout=60000)
    pg.wait_for_selector('text=/ Person', timeout=30000)
    pg.wait_for_timeout(1500)
    t = re.sub(r'\s+', ' ', pg.inner_text('body'))
    trip = re.search(r'(\d\d \w{3} \d{4}) - (\d\d \w{3} \d{4})', t)
    a = t.find('Please select your cabin(s)'); e = t.find('Best Price Guaranteed')
    seg = t[a + 27:e if e > a else None]
    seg = re.sub(r'Select cabin - (?:\d+ (?:person|people) ?)+', '|', seg)
    seg = re.sub(r'(/ Person(?: FULL| only \d+ spaces? left!)?)', r'\1|', seg)
    rows = {}
    for part in seg.split('|'):
        m = re.match(r'\s*(.+?) (\d+) People (.*?)(?:SAVE \d+% NT\$ [\d,]+ )?NT\$ ([\d,]+) / Person ?(FULL|only (\d+) spaces? left!)?\s*$', part, re.I)
        if m:
            st = 'FULL' if m[5] == 'FULL' else (m[6] if m[6] else 'avail')
            rows[m[1].strip()] = [int(m[4].replace(',', '')), st]
    return (trip.group(1), trip.group(2)) if trip else None, rows


def main(outf):
    res, notes = {}, []
    with sync_playwright() as p:
        b, c = common.new_context(p); pg = c.new_page()
        deps = {}
        for tab, name, slug, start, end, cab in CABL:
            key = f'{tab}|{name}'
            old = OLD.get(key, [None, None])
            try:
                if slug not in deps:
                    deps[slug] = departures(pg, slug); time.sleep(1.3)
                cands = deps[slug].get(start, [])
                if key in CACHE and CACHE[key] in cands:
                    cands = [CACHE[key]] + [x for x in cands if x != CACHE[key]]
                if not deps[slug]:
                    raise RuntimeError('no departures parsed')
                if not cands:
                    # departure exists but no "Select Cabin" link -> whole trip full
                    res[key] = [old[0], 'FULL']; notes.append(f'{key}: trip {start} has no bookable link (FULL)'); continue
                got = None
                for h in cands:
                    trip, rows = cabins(pg, h); time.sleep(1.3)
                    if trip and trip == (ddmmm(start), ddmmm(end)):
                        got = (h, rows); break
                if not got:
                    res[key] = [old[0], 'NOTFOUND']; notes.append(f'{key}: no tour {start}..{end} among {cands}'); continue
                h, rows = got; CACHE[key] = h
                alts = [x for x in cab.split('||') if x in rows]  # preferred cabin first, then fallbacks
                if not alts:
                    res[key] = [old[0], 'NOTFOUND']; notes.append(f'{key}: cabin "{cab}" not in {list(rows)}'); continue
                ok2 = [x for x in alts if rows[x][1] == 'avail' or (rows[x][1].isdigit() and int(rows[x][1]) >= 2)]
                cab = (ok2 or alts)[0]
                v = rows[cab] + [cab]
                if v[1] == 'FULL' and old[1] not in ('FULL', None):
                    time.sleep(5); _, rows2 = cabins(pg, h)  # suspicious -> confirm once
                    v = rows2.get(cab, v[:2]) + [cab]; notes.append(f'{key}: FULL re-checked -> {v[1]}')
                res[key] = v
            except Exception as ex:
                res[key] = [old[0], 'NOTFOUND'] if old[0] else [0, 'NOTFOUND']
                notes.append(f'{key}: ERROR {type(ex).__name__}: {str(ex)[:150]}')
        b.close()
    json.dump(CACHE, open(CACHE_F, 'w'), indent=0)
    json.dump({'cabins': res, 'notes': notes}, open(outf, 'w'), ensure_ascii=False, indent=1)
    for k, v in res.items(): print(k, v)
    for n in notes: print('NOTE', n)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else common.LB + '/build/cabins.json')
