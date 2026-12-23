# MANUAL §7 domestic rules: for every domestic leg in use, pick the cheapest feasible flight on the SAME date.
#  out (BKK->HKT): fly on the BOARDING DAY (user 11-24: no NYE in Phuket); depart >= intl arrival + 3h;
#                  land >= 4h (Khao Lak/Thap Lamu) / 3h (Phuket pickup) / 2h (airport) before boarding;
#                  if impossible, the evening before (never Dec 31). land within 2h of the LATEST safe flight (11-25), cheapest of those.
#  ret (HKT->BKK): user 11-25: EARLIEST feasible day after the boat, cheapest that day, no night flights;
#                  depart >= last dive + 24h; if flying on disembark day, depart >= off time + 3h;
#                  land <= intl departure - 3h
# Dec 31 flights must land by 22:00 (extends the 'no New Year on a plane' rule).
# Switch only when >= 100 TWD cheaper than the current flight (or current flight disappeared).
# Usage: select_dom.py <ow.json> <model.json>  -> updates work/dom_override.json, prints JSON list of switches
import sys, os, re, json, datetime as D
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common

MON = {m: i + 1 for i, m in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}
H = D.timedelta(hours=1)


def dt(iso, hm): return D.datetime.strptime(iso + ' ' + hm, '%Y-%m-%d %H:%M')


def leg_times(iso, label):
    a, b = re.findall(r'(\d\d:\d\d)', label.split(' · ')[0])[:2]
    x, y = dt(iso, a), dt(iso, b)
    return x, (y if y > x else y + D.timedelta(days=1))


def daytime(s):
    """'Dec 19 · Thap Lamu 18:00' -> (date, time or None)"""
    m = re.match(r'(\w{3}) (\d+)', s or '')
    if not m: return None, None
    mo = MON[m[1]]; y = 2026 if mo >= 11 else 2027
    t = re.findall(r'(\d\d:\d\d)', s)
    return D.date(y, mo, int(m[2])), (t[-1] if t else None)


def buffer_h(board):
    t = (board or '').lower()
    if 'airport' in t: return 2
    if 'khao lak' in t or 'thap lamu' in t: return 4
    return 3  # Phuket hotel / pier pickup


def leg_ok(b, iarr, iso, d0, a0):
    Bd, bt = daytime(b['board'])
    if d0.date() != Bd: return False
    lim = dt(iso, bt) - buffer_h(b['board']) * H if bt else dt(iso, '12:00')
    return d0 >= iarr + 3 * H and a0 <= lim


NIGHT_DEP = '21:00'  # user 11-25: no late-night / red-eye domestic flights (depart 06:00-21:00)


def daylight(iso, f):
    return '06:00' <= f['dep'] <= NIGHT_DEP


def pick_ret(OW, b, lastdive, idep):
    """Return HKT->BKK on the EARLIEST feasible day after the boat (cheapest that day):
    depart >= last dive + 24h, >= off time + 3h, 06:00-21:00, land <= intl departure - 3h."""
    od, ot = daytime(b['off'])
    lo0 = lastdive + 24 * H if lastdive else dt(str(od), '00:00')
    if ot: lo0 = max(lo0, dt(str(od), ot) + 3 * H)
    d = od
    while d <= idep.date():
        iso = str(d); day = OW.get(f'HKT|BKK|{iso}')
        if day:
            c = []
            for f in day:
                fd, fa = leg_times(iso, f['dep'] + '→' + f['arr'])
                if fd >= lo0 and fa <= idep - 3 * H and daylight(iso, f):
                    c.append((f['price'], fd.timestamp(), f))
            if c:
                return iso, min(c, key=lambda x: x[:2])[2]
        d += D.timedelta(days=1)
    return None


def pick_out(OW, b, iarr):
    """Outbound BKK->HKT on boarding day, landing buffer_h before boarding; else the evening before (never Dec 31)."""
    Bd, bt = daytime(b['board'])
    for d, last in ((Bd, None), (Bd - D.timedelta(days=1), '23:00')):
        iso = str(d)
        if iso == '2026-12-31' or d < iarr.date(): continue
        day = OW.get(f'BKK|HKT|{iso}')
        day = day or []
        lim = dt(iso, last) if last else (dt(iso, bt) - buffer_h(b['board']) * H if bt else dt(iso, '12:00'))
        c = []
        for f in day:
            fd, fa = leg_times(iso, f['dep'] + '→' + f['arr'])
            if fd >= iarr + 3 * H and fa <= lim and daylight(iso, f):
                c.append((-fa.timestamp(), f['price'], f))  # user 11-25: LATEST safe arrival; tie -> cheaper
        if c:
            latest = -min(c, key=lambda x: x[:2])[0]
            near = [x for x in c if -x[0] >= latest - 2 * 3600]  # land within 2h of the latest safe flight
            return iso, min(near, key=lambda x: (x[1], x[0]))[2]  # cheapest of those, tie -> later
    return None


def main(owf, modelf):
    OW = json.load(open(owf))['all']; M = json.load(open(modelf))
    OVF = common.LB + '/work/dom_override.json'
    OV = json.load(open(OVF)) if os.path.exists(OVF) else {}
    removed = set(json.load(open(common.LB + '/work/updates.json')).get('remove', []))
    sw, newkeys = [], {}
    for tab, T in M.items():
        if tab not in common.KEEP_TABS: continue
        i0, i1 = T['intl']
        _, iarr = leg_times(i0[4], i0[5]); idep, _ = leg_times(i1[4], i1[5])
        for name, b in T['boats'].items():
            if f'{tab}|{name}' in removed: continue
            for i, leg in enumerate(b['dom'][:2]):
                _, lab, fr, to, iso, label, price = leg
                day = OW.get(f'{fr}|{to}|{iso}')
                day = day or []
                cd, ca = leg_times(iso, label)
                cur_dep = cd.strftime('%H:%M')
                lo, hi_arr = None, None
                if i == 0:
                    ch = pick_out(OW, b, iarr)
                    if not ch: continue
                    nd, f = ch
                    if (nd, f['dep']) == (iso, cur_dep): continue
                    cur = [x for x in day if x['dep'] == cur_dep]
                    cur_p = min(x['price'] for x in cur) if cur else None
                    newlab = f"{f['air_en']} {f['dep']}→{f['arr']}"
                    OV[f'{tab}|{name}|0'] = {'date': nd, 'label': newlab}
                    newkeys[f'{fr}|{to}|{nd}|{f["dep"]}'] = f['price']
                    sw.append(dict(tab=tab, boat=name, leg='去程', date=nd, old=f'{iso[5:].replace("-", "/")} {label}', old_price=cur_p if cur_p is not None else price,
                                   old_listed=cur_p is not None, new=newlab, new_price=f['price'],
                                   why='上船當天、最晚又趕得上集合的班機' if nd == str(daytime(b['board'])[0]) else '當天趕不上集合，改搭前一天最晚的班機'))
                    continue
                else:
                    m = re.match(r'~([\d.]+)h', b.get('last') or '')
                    lastdive = cd - float(m[1]) * H if m else None
                    ch = pick_ret(OW, b, lastdive, idep)
                    if not ch: continue
                    nd, f = ch
                    if (nd, f['dep']) == (iso, cur_dep): continue
                    cur = [x for x in day if x['dep'] == cur_dep]
                    cur_p = min(x['price'] for x in cur) if cur else None
                    newlab = f"{f['air_en']} {f['dep']}→{f['arr']}"
                    OV[f'{tab}|{name}|1'] = {'date': nd, 'label': newlab}
                    newkeys[f'{fr}|{to}|{nd}|{f["dep"]}'] = f['price']
                    sw.append(dict(tab=tab, boat=name, leg='回程', date=nd, old=f'{iso[5:].replace("-", "/")} {label}', old_price=cur_p if cur_p is not None else price,
                                   old_listed=cur_p is not None, new=newlab, new_price=f['price'],
                                   why=('改成下船後最早可飛的一天' if nd != iso else ('不搭 21:00 後的夜班' if cur_dep > NIGHT_DEP else '同一天較便宜'))))
    json.dump(OV, open(OVF, 'w'), ensure_ascii=False, indent=1)
    U = json.load(open(common.LB + '/work/updates.json'))
    U['flights'].update(newkeys)
    json.dump(U, open(common.LB + '/work/updates.json', 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(sw, ensure_ascii=False))


if __name__ == '__main__':
    main(*sys.argv[1:3])
