# Dive-site routes for cute-addon's map, generated from each departure's liveaboard.com itinerary
# (trip title + "Sample Itinerary" section). Writes work/routes.json {"tab|boat": [site keys]}.
# Manual overrides in work/routes_manual.json win (e.g. Lapat = user's dive-site list).
import sys, os, re, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
CABL = [r for r in json.load(open(os.path.join(HERE, 'cabl.json'))) if r[0] in common.KEEP_TABS]
CACHE = json.load(open(os.path.join(HERE, 'tourid_cache.json')))
KW = [('similan', r'Similan|Elephant Head|Elephant Rock|West of Eden|Honeymoon Bay|Princess Bay|Three Trees|3 Trees|Turtle Rock|Island No\.? ?[4-9]'),
      ('bon', r'Koh Bon|\bBon\b'), ('tachai', r'Tachai'), ('richelieu', r'Richelieu'),
      ('surin', r'Surin'), ('boonsung', r'Boon ?s(?:u|oo)ng')]
OUTF = common.LB + '/work/routes.json'
out = json.load(open(OUTF)) if os.path.exists(OUTF) else {}
with sync_playwright() as p:
    b, c = common.new_context(p); pg = c.new_page()
    for tab, name, slug, start, end, cab in CABL:
        h = CACHE.get(f'{tab}|{name}')
        if not h: continue
        tid, bid = re.search(r'tourid=(\d+)', h)[1], re.search(r'boatid=(\d+)', h)[1]
        try:
            pg.goto(f'https://www.liveaboard.com/itinerary-skeleton/getpopup?boatID={bid}&tourID={tid}&languageID=1&curr=TWD&showPrices=true', timeout=60000)
            t = re.sub(r'\s+', ' ', pg.inner_text('body'))
        except Exception as ex:
            print('ERR', tab, name, ex); continue
        title = t.split(' Duration ')[0]
        i = t.lower().find('sample itinerary'); e = t.find('The last dive', i)
        e = min([x for x in (e, t.find('Marine Life', i), t.find('Diving Certification', i)) if x > 0] or [len(t)])
        src = title + ' ' + (t[i:e] if i >= 0 else '')
        sites = [k for k, rx in KW if re.search(rx, src, re.I)]
        if sites:
            out[f'{tab}|{name}'] = sites
        print(tab, name, sites)
        time.sleep(1.3)
    b.close()
json.dump(out, open(OUTF, 'w'), ensure_ascii=False, indent=1)
