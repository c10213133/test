# Applies automatic domestic-flight choices from dom_override.json (written by scrapers/select_dom.py).
# {"tab|boat|0": {"date": "YYYY-MM-DD", "label": "Airline HH:MM→HH:MM"}}   outbound: may change date
# {"tab|boat|1": {...}}                                                   return: same-date swap only
# When the outbound date changes, the timeline (tl), Bangkok days (bkk) and Bangkok hours are rebuilt.
# Imported at the end of patch_dj.py, so assemble.py and gen_batches.py both see it.
import json, os, re, datetime as D
import data, patch_auto

F = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dom_override.json')
OV = json.load(open(F)) if os.path.exists(F) else {}
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']


def times(iso, label):
    a, b = re.findall(r'(\d\d:\d\d)', label.split(' · ')[0])[:2]
    x = D.datetime.strptime(iso + ' ' + a, '%Y-%m-%d %H:%M'); y = D.datetime.strptime(iso + ' ' + b, '%Y-%m-%d %H:%M')
    return x, (y if y > x else y + D.timedelta(days=1))


def short(d): return f'{MON[d.month - 1]} {d.day}'


def rng(a, b):
    if a == b: return short(a)
    return f'{short(a)}–{b.day}' if a.month == b.month else f'{short(a)}–{short(b)}'


def hrs(td): return td.total_seconds() / 3600


def board_date(b):
    m = re.match(r'(\w{3}) (\d+)', b.get('board', ''))
    mo = MON.index(m[1]) + 1
    return D.date(2026 if mo >= 11 else 2027, mo, int(m[2]))


def bkk_from_tl(tl):
    out = []
    for x in tl:
        if x.startswith('Bangkok (night) '): out.append(x[len('Bangkok (night) '):] + ' a.m.')
        elif x.startswith('Bangkok '): out.append(x[len('Bangkok '):])
    return ' + '.join(out)


def off_date(b):
    m = re.match(r'(\w{3}) (\d+)', b.get('off', ''))
    mo = MON.index(m[1]) + 1
    return D.date(2026 if mo >= 11 else 2027, mo, int(m[2]))


for tab, boats in data.BOATS.items():
    i0, i1 = data.INTL[tab][0], data.INTL[tab][1]
    _, iarr = times(i0[4], i0[5])
    idep, _ = times(i1[4], i1[5])
    for b in boats:
        for i in (0, 1):
            o = OV.get(f"{tab}|{b['name']}|{i}")
            if not o or i >= len(b['dom']):
                continue
            old = b['dom'][i]
            if (old[4], old[5]) == (o['date'], o['label']):
                continue
            nd_date = D.date.fromisoformat(o['date'])
            new = patch_auto.fix(old[:1] + (short(nd_date),) + old[2:4] + (o['date'], o['label'], old[6]))
            od, oa = times(old[4], old[5]); nd, na = times(new[4], new[5])
            b['dom'][i] = new
            m = re.match(r'~(\d+)h \((\d+) \+ (\d+)\)', b.get('hours', ''))
            if m:
                f, l = int(m[2]), int(m[3])
                if i == 0: f = round(hrs(nd - iarr))
                else: l = round(hrs(idep - na))
                b['hours'] = f'~{f + l}h ({f} + {l})'
            if i == 1:
                m = re.match(r'~([\d.]+)h', b.get('last', ''))
                if m:
                    lv = float(m[1]) + hrs(nd - od)
                    b['last'] = f'~{lv:.0f}h ' + ('✓' if lv >= 24 else '⚠️')
            if i == 0 and old[4] != o['date']:
                A, O, Bd = iarr.date(), nd_date, board_date(b)
                k = next(j for j, x in enumerate(b['tl']) if x.startswith('~'))
                pre = [('Bangkok (night) ' if O == A else 'Bangkok ') + rng(A, O)]
                if O < Bd: pre.append('Phuket ' + rng(O, Bd))
                b['tl'] = pre + b['tl'][k:]
                b['bkk'] = bkk_from_tl(b['tl'])
            if i == 1 and old[4] != o['date']:
                R, Off = nd_date, off_date(b)
                k = next(j for j, x in enumerate(b['tl']) if x.startswith('~'))
                home = [x for x in b['tl'] if x.startswith('Home')]
                end = idep.date() - D.timedelta(days=1) if idep.hour < 6 else idep.date()
                post = []
                if R > Off: post.append('Phuket ' + rng(Off, R))
                post.append('Bangkok ' + (rng(R, end) if end > R else short(R) + (' (transit)' if idep.hour < 6 and end <= R else '')))
                b['tl'] = b['tl'][:k + 1] + post + home
                b['bkk'] = bkk_from_tl(b['tl'])
