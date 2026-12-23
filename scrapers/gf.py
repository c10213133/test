# Google Flights helpers: page loading and aria-label parsing (zh-TW, TWD)
import re, time

AIR_EN = {'泰越捷航空': 'Thai VietJet', '泰國亞洲航空': 'Thai AirAsia', '曼谷航空': 'Bangkok Airways',
          'THAI': 'Thai Airways', '泰國航空': 'Thai Airways', '泰國獅航': 'Thai Lion Air',
          '泰國微笑航空': 'Thai Smile', '越捷航空': 'VietJet Air', '中華航空': 'China Airlines',
          '長榮航空': 'EVA Air', '星宇航空': 'Starlux'}
AIRPORT = {'BKK': '素萬那普', 'HKT': '布吉', 'DMK': '廊曼', 'TPE': '桃園', 'KHH': '高雄'}

T = r'(凌晨|清晨|上午|中午|下午|晚上)(\d{1,2}):(\d\d)'
LAB = re.compile(r'(?:(來回總價) )?(\d[\d,]*) 新台幣起。 搭乘(.+?)的(.+?)航班。 星期., (\d+)月 (\d+) ' + T +
                 r' 於(.+?)出發，星期., (\d+)月 (\d+) ' + T + r' 抵達(.+?)。')


def hhmm(p, h, m):
    h = int(h)
    if p in ('凌晨', '清晨', '上午'):
        h = h % 12
    elif p == '中午':
        h = 12 if h == 12 else (h + 12 if h <= 2 else h)
    else:  # 下午 晚上
        h = h % 12 + 12
    return f'{h:02d}:{m}'


def parse(label):
    m = LAB.search(label)
    if not m:
        return None
    g = m.groups()
    return dict(rt=bool(g[0]), price=int(g[1].replace(',', '')), air=g[2], kind=g[3],
                direct='直達' in g[3], dmon=int(g[4]), dday=int(g[5]), dep=hhmm(*g[6:9]), dap=g[9],
                amon=int(g[10]), aday=int(g[11]), arr=hhmm(*g[12:15]), aap=g[15])


JS_LABELS = '''()=>[...document.querySelectorAll('li [aria-label*="新台幣"]')].filter(e=>e.offsetParent).map(e=>e.getAttribute('aria-label'))'''


def _labels(pg):
    seen, out = set(), []
    for x in pg.evaluate(JS_LABELS):
        if x not in seen:
            seen.add(x); out.append(x)
    return out


def _wait_results(pg, timeout=25):
    t0 = time.time()
    last = -1
    while time.time() - t0 < timeout:
        body = pg.inner_text('body')
        if '系統發生錯誤' in body:
            return 'error'
        n = len(pg.evaluate(JS_LABELS))
        if n and n == last:
            return 'ok'
        last = n
        pg.wait_for_timeout(1500)
    return 'ok' if last > 0 else 'empty'


def _ok(r, e):
    """e = (month, day, dep_airport_fragment, arr_airport_fragment)"""
    return (r['dmon'], r['dday']) == e[:2] and (len(e) < 3 or e[2] in r['dap']) and (len(e) < 4 or e[3] in r['aap'])


def load(pg, url, more=True, tries=5, expect=None):
    """Open a Google Flights URL and return the parsed visible result rows."""
    st = None
    for i in range(tries):
        if i:
            pg.wait_for_timeout(4000 * i)
        pg.goto('about:blank')
        pg.goto(url, wait_until='domcontentloaded', timeout=60000)
        st = _wait_results(pg)
        if st == 'error':
            try:
                pg.get_by_role('button', name='重新載入').first.click(timeout=5000)
                pg.wait_for_timeout(3000); st = _wait_results(pg)
            except Exception:
                pass
        if st == 'ok':
            rows = [r for r in (parse(x) for x in _labels(pg)) if r]
            if rows and expect:
                # results must belong to this query (SPA can show the previous search briefly)
                for _ in range(8):
                    if any(_ok(r, expect) for r in rows): break
                    pg.wait_for_timeout(1500)
                    rows = [r for r in (parse(x) for x in _labels(pg)) if r]
                rows = [r for r in rows if _ok(r, expect)]
            if rows:
                break
            st = 'unparsed/stale'
    else:
        raise RuntimeError(f'Google Flights load failed ({st}): {url}')
    if more:
        b = pg.get_by_role('button', name='查看更多航班')
        if b.count():
            try:
                b.first.click(timeout=5000); pg.wait_for_timeout(3000); _wait_results(pg, 10)
            except Exception:
                pass
    rows2 = [r for r in (parse(x) for x in _labels(pg)) if r]
    rows2 = [r for r in rows2 if not expect or _ok(r, expect)]
    return rows2 if len(rows2) >= len(rows) else rows


def returns_for(pg, url, air_zh, dep_hhmm, tries=3, expect=None, ret_expect=None):
    """On a round-trip results page, click the outbound row (airline, dep time) and return parsed return rows."""
    for i in range(tries):
        rows = load(pg, url, expect=expect)
        items = pg.evaluate('''()=>[...document.querySelectorAll('li [aria-label*="新台幣"]')].filter(e=>e.offsetParent).map((e,i)=>{e.setAttribute('data-lbidx',i);return [i,e.getAttribute('aria-label')]})''')
        bb = None
        for i2, lab in items:
            r = parse(lab)
            if r and r['air'] == air_zh and r['dep'] == dep_hhmm:
                bb = pg.evaluate('''(i)=>{const li=document.querySelector('[data-lbidx="'+i+'"]').closest('li');li.scrollIntoView({block:'center'});const r=li.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}''', i2)
                break
        if not bb:
            continue
        before = pg.url
        pg.mouse.click(bb[0] + bb[2] * 0.3, bb[1] + bb[3] / 2)
        for _ in range(10):
            pg.wait_for_timeout(1500)
            if pg.url != before:
                break
        pg.wait_for_timeout(2000)
        st = _wait_results(pg)
        if st == 'error':
            pg.goto(pg.url, wait_until='domcontentloaded'); st = _wait_results(pg)
        if st == 'ok':
            for _ in range(10):
                rows = [r for r in (parse(x) for x in _labels(pg)) if r]
                rows = [r for r in rows if not ret_expect or _ok(r, ret_expect)]
                if rows:
                    return rows
                pg.wait_for_timeout(1500)
    return None
