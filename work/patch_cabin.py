# Cabin-type overrides (user 11-25: Bunmee 4 -> ensuite Marina cabin, not the shared-bathroom Horizon).
# Price/availability come from updates.json cabins (cabins.py tracks "Marina Double Cabin", fallback "Marina Double/Twin Cabin").
import json, os, data
IMG = 'https://img.liveaboard.com/picture_library/'
U = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'updates.json')))
for tab, boats in data.BOATS.items():
    for b in boats:
        if b['slug'] != 'bunmee-4':
            continue
        c = U.get('cabins', {}).get(f"{tab}|{b['name']}", [])
        if len(c) < 3 or not c[2].startswith('Marina'):
            continue  # price not yet scraped for the Marina cabin -> keep old labels
        twin = c[2] == 'Marina Double/Twin Cabin'
        b['cabinname'] = 'Marina · ' + ('double/twin' if twin else 'double')  # user 11-26: no '· ensuite' label
        b['boatcost'] = [('Cabin (Marina, double)', b['boatcost'][0][1])] + b['boatcost'][1:]
        b['img'] = IMG + 'boat/6223/cabins/10673/liveaboard-bunmee-4--marina-premium.jpg'
        b['tag'] = b['tag'].replace(' · shared bathroom', '')

# user 11-26: drop Park fee from every boat
for tab, boats in data.BOATS.items():
    for b in boats:
        b['boatcost'] = [x for x in b['boatcost'] if not x[0].lower().startswith('park fee')]

# user 11-26: count every dive starting at/after 17:00 as a night dive (from each boat's sample itinerary on liveaboard.com)
NIGHT = {'lapat': '3', 'krishna-2': '2', 'bunmee-4': '3', 'raga': '3', 'manta-queen-2': '2', 'manta-queen-7': '3',
         'camic': '3', 'sawasdee-fasai': '3', 'deep-andaman-queen': '1–3', 'pawara': '3'}
for tab, boats in data.BOATS.items():
    for b in boats:
        if b['slug'] in NIGHT: b['night'] = NIGHT[b['slug']]

# user 11-26: Raga nitrox is per trip -> also show the per-tank equivalent (trip price / dive count)
import re as _re
for tab, boats in data.BOATS.items():
    for b in boats:
        m = _re.search(r'~(\d+)', b.get('days', '')); t = _re.match(r'([\d,]+) THB / trip$', b.get('nitrox', ''))
        if b['slug'] == 'raga' and m and t:
            b['nitrox'] += f" (~{round(int(t.group(1).replace(',', '')) / int(m.group(1)))} / tank)"
