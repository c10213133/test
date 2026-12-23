# Count dives starting at/after 17:00 in each tracked boat's itinerary (user 11-26: 17:00 later = night dive).
# Writes work/night_override.json {"tab|boat": {"n": count, "times": [...]}}
import sys, os, re, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
CABL = json.load(open(os.path.join(HERE, 'cabl.json')))
CACHE = json.load(open(os.path.join(HERE, 'tourid_cache.json')))
out = {}
with sync_playwright() as p:
    b, c = common.new_context(p); pg = c.new_page()
    for tab, name, slug, start, end, cab in CABL:
        h = CACHE.get(f'{tab}|{name}')
        if not h: continue
        tid, bid = re.search(r'tourid=(\d+)', h)[1], re.search(r'boatid=(\d+)', h)[1]
        pg.goto(f'https://www.liveaboard.com/itinerary-skeleton/getpopup?boatID={bid}&tourID={tid}&languageID=1&curr=TWD&showPrices=true', timeout=60000)
        t = re.sub(r'\s+', ' ', pg.inner_text('body'))
        t = t[:t.find('Diving Certification')] if 'Diving Certification' in t else t
        os.makedirs(common.LB + '/build/itin', exist_ok=True); open(f"{common.LB}/build/itin/{tab}-{slug}.txt", 'w').write(t)
        dives = re.findall(r'(\d{1,2})[:.](\d\d)\s*(?:-\s*\d{1,2}[:.]\d\d\s*)?(?:[^.]{0,15})?(?:Dive|dive|DIVE)\s*#?\s*\d*\s*([^.]{0,60})', t)
        night = [f'{h}:{m} {d.strip()[:40]}' for h, m, d in dives if int(h) >= 17 and 'snorkel' not in d.lower()]
        out[f'{tab}|{name}'] = {'n': len(night), 'times': night, 'total_dives': len(dives)}
        print(tab, name, len(night), night)
        time.sleep(1.3)
    b.close()
json.dump(out, open(common.LB + '/work/night_override.json', 'w'), ensure_ascii=False, indent=1)
