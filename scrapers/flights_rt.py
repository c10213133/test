# International round-trip "from" prices from Google Flights (replaces RTJ).
# Reads work/rt_batch.json (pages + key prefixes + wanted keys).
# Output argv[1]: {"rtres": {key: from_price}, "all": {prefix: {airline|HH:MM: price}}, "notes": [...]}
# Also: verify(prefix, air_zh, out_hhmm, ret_hhmm) -> same-airline round-trip total (click outbound, read return).
import sys, os, re, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common, gf
from playwright.sync_api import sync_playwright


def plan():
    A = json.load(open(common.LB + '/work/rt_batch.json'))
    pages, url, keys = [], None, []
    for a in A:
        if a['name'] == 'navigate':
            url = a['input']['url']
        elif a['name'] == 'javascript_tool':
            tx = a['input']['text']
            m = re.search(r"RTJ\)\('([^']+)'\)", tx)
            if m:
                pages.append((m[1], url))
            m = re.search(r'const K=(\[.*?\]);', tx)
            if m:
                keys = json.loads(m[1])
    return pages, keys


def md(iso):
    return (int(iso[5:7]), int(iso[8:10]))


def ap(pf):
    o = [x for x in pf.split('|') if x[:3] in ('TPE', 'KHH')][0]
    dest = 'DMK' if o.endswith('-DMK') else 'BKK'
    return (gf.AIRPORT[o[:3]], gf.AIRPORT[dest])


def url_for(prefix):
    for pf, u in plan()[0]:
        if pf == prefix:
            return u


def main(outf):
    pages, keys = plan()
    allp, notes = {}, []
    todo = pages
    with sync_playwright() as p:
      for attempt in range(2):
        if attempt:
            if not failed: break
            time.sleep(30); todo = failed
        failed = []
        b, c = common.new_context(p); pg = c.new_page()
        for pf, u in todo:
            try:
                rows = gf.load(pg, u, expect=md(pf.split('|')[-2]) + ap(pf))
            except Exception as ex:
                failed.append((pf, u))
                if attempt: notes.append(f'{pf}: ERROR {ex}')
                continue
            d = {}
            for r in rows:
                if not r['rt']:
                    continue
                k = f"{r['air']}|{r['dep']}"
                d[k] = min(d.get(k, 10 ** 9), r['price'])
            if not d:
                failed.append((pf, u))
                if attempt: notes.append(f'{pf}: no round-trip rows')
                continue
            allp[pf] = d
            print(pf, len(d), 'airline/time combos')
            time.sleep(2)
        b.close()
    res = {}
    for k in keys:
        pf, air_t = k.rsplit('|', 2)[0], '|'.join(k.rsplit('|', 2)[1:])
        v = allp.get(pf, {}).get(air_t)
        if v is not None:
            res[k] = v
        elif pf in allp:
            notes.append(f'{k}: not listed')
    json.dump({'rtres': res, 'all': allp, 'notes': notes}, open(outf, 'w'), ensure_ascii=False, indent=1)
    for n in notes: print('NOTE', n)


def verify(prefix, air_zh, out_hhmm, ret_hhmm):
    u = url_for(prefix)
    with sync_playwright() as p:
        b, c = common.new_context(p); pg = c.new_page()
        try:
            rows = gf.returns_for(pg, u, air_zh, out_hhmm, expect=md(prefix.split('|')[-2]) + ap(prefix), ret_expect=md(prefix.split('|')[-1]) + ap(prefix)[::-1])
        finally:
            b.close()
    if not rows:
        return None
    ps = [r['price'] for r in rows if r['rt'] and r['air'] == air_zh and r['dep'] == ret_hhmm]
    return min(ps) if ps else None


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'verify':
        print(verify(*sys.argv[2:6]))
    else:
        main(sys.argv[1] if len(sys.argv) > 1 else common.LB + '/build/rt.json')
