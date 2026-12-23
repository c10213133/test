#!/usr/bin/env python3
# Full automatic update (MANUAL §5 steps 1-7) for the liveaboard comparison page.
# Usage: run.py [--no-push] [--skip-scrape]
import sys, os, re, json, shutil, subprocess, datetime as D, fcntl, glob
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common
LB = common.LB; W = LB + '/work'; BLD = LB + '/build'
TZ = D.timezone(D.timedelta(hours=8))
NOW = D.datetime.now(TZ)
STAMP = NOW.strftime('%Y%m%d-%H%M')
os.makedirs(LB + '/logs', exist_ok=True); os.makedirs(LB + '/reports', exist_ok=True); os.makedirs(BLD, exist_ok=True)
LOG = open(f'{LB}/logs/run-{STAMP}.log', 'w')
PUSH = '--no-push' not in sys.argv
SKIP = '--skip-scrape' in sys.argv
CABL = json.load(open(os.path.join(HERE, 'cabl.json')))
ALSO = {'dec': 'also4', 'xmas': 'also', 'ny': 'also2', 'jan': 'also3'}
KEEP = common.KEEP_TABS
TABN = {'dec': '12月', 'xmas': '聖誕', 'ny': '新年', 'jan': '1月'}
ENV = dict(os.environ, PATH=os.path.expanduser('~/bin') + ':' + os.environ.get('PATH', ''))


def log(*a):
    s = ' '.join(str(x) for x in a); print(s); LOG.write(s + '\n'); LOG.flush()


def sh(cmd, cwd=None, timeout=1800, check=True):
    log('$', cmd)
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=ENV)
    LOG.write(r.stdout + r.stderr); LOG.flush()
    if check and r.returncode:
        raise RuntimeError(f'{cmd} failed rc={r.returncode}: {r.stderr[-500:]}')
    return r


def jload(p, d=None):
    return json.load(open(p)) if os.path.exists(p) else d


def jsave(p, o):
    json.dump(o, open(p, 'w'), ensure_ascii=False, indent=1)


def stage():
    for f in glob.glob(W + '/*.py') + glob.glob(W + '/*.json') + glob.glob(W + '/*.html'):
        shutil.copy(f, BLD)


def model():
    stage()
    return json.loads(sh(f'python3 {HERE}/model.py {BLD}').stdout)


def scrape(name, script, out):
    try:
        sh(f'timeout 1500 python3 -u {HERE}/{script} {out}', timeout=1600)
        return jload(out)
    except Exception as ex:
        log('SCRAPE FAIL', name, ex); return None


def main():
    lock = open(LB + '/.run.lock', 'w')
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    notes = []
    sh('git fetch -q origin main && git reset -q --hard origin/main', cwd=LB + '/test')
    before = model()
    jsave(BLD + '/model_before.json', before)
    U = jload(W + '/updates.json')
    old_cab = dict(U.get('cabins', {}))

    # ---- scrape ----
    if SKIP:
        cab, ow, rt = jload(BLD + '/cabins.json'), jload(BLD + '/ow.json'), (None if '--no-rt' in sys.argv else jload(BLD + '/rt.json'))
    else:
        cab = scrape('cabins', 'cabins.py', BLD + '/cabins.json')
        try:
            sh(f'timeout 600 python3 -u {HERE}/routes.py', timeout=700)  # dive-site map for cute-addon
        except Exception as ex:
            log('routes.py failed', ex)
        ow = scrape('ow', 'flights_ow.py', BLD + '/ow.json')
        rt = scrape('rt', 'flights_rt.py', BLD + '/rt.json')
    stale = [n for n, x in (('船位', cab), ('國內線', ow), ('國際線', rt)) if not x]

    # ---- cabins -> updates.json ----
    newfull, reopened = [], []
    if cab:
        notes += cab['notes']
        rem = set(U.get('remove', []))
        def full(v): return v[1] == 'FULL' or (v[1].isdigit() and int(v[1]) < 2)  # 2 people
        for k, v in cab['cabins'].items():
            if v[1] == 'NOTFOUND':
                continue
            o = old_cab.get(k)
            U['cabins'][k] = v
            if full(v) and k not in rem:
                newfull.append(k); rem.add(k)
            elif not full(v) and k in rem:
                reopened.append(k); rem.discard(k)
        U['remove'] = sorted(rem)
        A = jload(W + '/also_auto.json', {})
        for k in newfull:
            tab, name = k.split('|', 1)
            b = before[tab]['boats'].get(name, {})
            start = (b.get('boat') or '').split(' – ')[0] or next((c[3] for c in CABL if c[0] == tab and c[1] == name), '')
            A.setdefault(ALSO[tab], []).append([name, start, f'Double cabin full ({NOW.strftime("%b %-d")})'])
            if name in A.get('_drop', {}).get(ALSO[tab], []): A['_drop'][ALSO[tab]].remove(name)
        for k in reopened:
            tab, name = k.split('|', 1)
            A[ALSO[tab]] = [r for r in A.get(ALSO[tab], []) if r[0] != name]
            A.setdefault('_drop', {}).setdefault(ALSO[tab], [])
            if name not in A['_drop'][ALSO[tab]]: A['_drop'][ALSO[tab]].append(name)
        jsave(W + '/also_auto.json', A)
    # ---- one-way flights ----
    if ow:
        notes += ow['notes']
        U['flights'].update(ow['flights'])
    jsave(W + '/updates.json', U)

    # ---- round trips ----
    rtlog = ''
    if rt:
        notes += rt['notes']
        jsave(BLD + '/rtres.json', rt['rtres'])
        oldcur = {t: [r for r in jload(f'{W}/rt_{t}.json')['rows'] if r.get('cur')][0] for t in KEEP}
        rtlog = sh(f'python3 {W}/rt_apply.py', cwd=W).stdout
        import flights_rt
        for t in KEEP:
            d = jload(f'{W}/rt_{t}.json'); cur = [r for r in d['rows'] if r.get('cur')][0]
            o = oldcur[t]
            if cur['k'] == o['k'] and abs(cur['price'] - o['price']) <= 500:
                continue
            k = cur['k']; pf, air, outt = k.rsplit('|', 2)
            rett = re.findall(r'\d\d:\d\d', cur['ret'])[0]
            v = None
            for _ in range(2):
                try:
                    v = flights_rt.verify(pf, air, outt, rett)
                except Exception as ex:
                    log('verify error', ex)
                if v: break
            if v and k in rt['rtres']:
                adj = v - rt['rtres'][k]
                log('VERIFY', t, k, 'same-airline', v, 'adj', cur.get('adj', 0), '->', adj)
                notes.append(f'{TABN[t]} 國際線 {cur["air"]} 點進去驗證同航空來回 = {v:,}')
                cur['adj'] = adj; jsave(f'{W}/rt_{t}.json', d)
            else:
                notes.append(f'{TABN[t]} 國際線 {cur["air"]} 變動 >500 但無法點進去驗證（沿用 adj）')
        rtlog += sh(f'python3 {W}/rt_apply.py', cwd=W).stdout

    # ---- domestic selection (§7) ----
    switches = []
    if ow:
        stage(); jsave(BLD + '/model_pre.json', json.loads(sh(f'python3 {HERE}/model.py {BLD}').stdout))
        switches = json.loads(sh(f'python3 {HERE}/select_dom.py {BLD}/ow.json {BLD}/model_pre.json').stdout)
    stage(); sh(f'python3 {W}/gen_batches.py', cwd=W)

    # ---- build ----
    os.utime(W + '/updates.json')
    stage()
    asm = sh('python3 assemble.py', cwd=BLD).stdout
    sh('python3 finish.py', cwd=BLD)
    page = open(LB + '/thailand-liveaboard-plan.html').read()
    if 'tagline' not in page:
        raise RuntimeError('tagline missing after finish.py')
    after = model()
    # cute-addon keeps hand-written ROUTE/NOTE (keyed by boat section id) and RULES (comparison row names)
    try:
        A_ = open(W + '/cute-addon.html').read(); P_ = page
        rk = set(re.findall(r'"([a-z]\d)"\s*:\s*\[', P_[P_.find('var ROUTE='):P_.find('var ROUTE=') + 3000]))  # ROUTE as built
        ids = {i for i in re.findall(r'<section class="opt [^"]*" id="([a-z]\d)"', P_)}
        if ids - rk: notes.append('cute-addon ROUTE 缺少這些船的潛點：' + ', '.join(sorted(ids - rk)))
        rows = set(re.findall(r"'([^']+)':\['(?:min|max|maxd|new)'", A_))
        missing = [r for r in rows if r != 'Total / person' and f'<td>{r}</td>' not in P_]
        if missing: notes.append('cute-addon RULES 的列名在頁面找不到：' + ', '.join(missing))
    except Exception as ex:
        notes.append(f'cute-addon check error: {ex}')

    # ---- publish ----
    for d in ('test', 'liveaboard-site', 'artifact'):
        os.makedirs(f'{LB}/{d}', exist_ok=True)
    sh('git fetch -q origin main && git reset -q --hard origin/main', cwd=LB + '/test')  # sync right before publishing
    shutil.copy(LB + '/thailand-liveaboard-plan.html', LB + '/test/index.html')
    shutil.copy(LB + '/thailand-liveaboard-plan.html', LB + '/liveaboard-site/index.html')
    sh(f'rm -f {LB}/liveaboard-site.zip && zip -qr liveaboard-site.zip liveaboard-site', cwd=LB)
    pushed = '未推送（--no-push）'
    if PUSH:
        msg = f'Auto-update {NOW.strftime("%b %-d %H:%M")}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
        sh('git add -A', cwd=LB + '/test')
        if sh('git diff --cached --quiet', cwd=LB + '/test', check=False).returncode:
            open(BLD + '/commitmsg', 'w').write(msg)
            sh(f'git -c user.name=c10213133 -c user.email=c10213133@users.noreply.github.com commit -q -F {BLD}/commitmsg', cwd=LB + '/test')
            for i in range(4):
                if sh('git -c push.negotiate=true push -q origin HEAD:main', cwd=LB + '/test', check=False).returncode == 0:
                    pushed = '已推送到 GitHub Pages'; break
                sh(f'sleep {2 ** (i + 1)}', check=False)
            else:
                pushed = '推送失敗（見 log）'
        else:
            pushed = '頁面沒有變動，未推送'

    # ---- report ----
    rep = report(before, after, old_cab, U, newfull, reopened, switches, rtlog, stale, notes, pushed)
    open(f'{LB}/reports/report-{STAMP}.txt', 'w').write(rep)
    open(f'{LB}/reports/latest.txt', 'w').write(rep)
    with open(W + '/RUN_NOTES.txt', 'a') as f:
        f.write(f'[{NOW.strftime("%b %-d %H:%M")} server cron] ' + ('; '.join(
            [f'new FULL {", ".join(newfull)}' if newfull else ''] +
            [f'{s["tab"]} {s["boat"]} {s["leg"]} -> {s["new"]} ({s["new_price"]})' for s in switches]).strip('; ') or 'no changes') +
            (f'; stale: {",".join(stale)}' if stale else '') + '\n')
    log(rep)
    notify(rep)


def fmt(n): return f'{n:,}'


def report(before, after, old_cab, U, newfull, reopened, switches, rtlog, stale, notes, pushed):
    L = [f'船宿比價頁自動更新 {NOW.strftime("%m/%d %H:%M")}（台北時間）', '']
    if stale:
        L.append(f'⚠️ 本次沒抓到：{"、".join(stale)}（沿用上次資料）'); L.append('')
    L.append('【新滿房】')
    L += [f'- {TABN[k.split("|")[0]]} {k.split("|")[1]}：雙人房滿了，已下架' for k in newfull] or ['- 無']
    L.append('')
    L.append('【重新有空位、已放回頁面】')
    L += [f'- {TABN[k.split("|")[0]]} {k.split("|")[1]}：剩 {U["cabins"][k][1]} 位' for k in reopened] or ['- 無']
    L.append('')
    L.append('【價格變動 > 100 元】')
    ch = []
    for k, v in U['cabins'].items():
        o = old_cab.get(k)
        if o and o[0] and v[0] and abs(v[0] - o[0]) > 100:
            ch.append(f'- 船價 {TABN[k.split("|")[0]]} {k.split("|")[1]}：{fmt(o[0])} → {fmt(v[0])}')
    seen = set()
    for tab in [t for t in after if t in KEEP]:
        bi, ai = before[tab]['intl'][0], after[tab]['intl'][0]
        if bi[6] and ai[6] and abs(ai[6] - bi[6]) > 100:
            ch.append(f'- 國際線 {TABN[tab]} {ai[5].replace(" · round trip", "")}：{fmt(bi[6])} → {fmt(ai[6])}')
        for name, b in after[tab]['boats'].items():
            ob = before[tab]['boats'].get(name)
            if not ob: continue
            for x, y in zip(ob['dom'], b['dom']):
                key = (y[2], y[3], y[4], y[5])
                if x[5] == y[5] and abs(y[6] - x[6]) > 100 and key not in seen:
                    seen.add(key); ch.append(f'- 國內線 {y[1]} {y[2]}→{y[3]} {y[5]}：{fmt(x[6])} → {fmt(y[6])}')
    L += ch or ['- 無']
    L.append('')
    L.append('【換班機】')
    sl = []
    for s in switches:
        why = s.get('why') or (f'原班機現價 {fmt(s["old_price"])}，便宜 {fmt(s["old_price"] - s["new_price"])}' if s['old_listed'] else '原班機查不到了')
        sl.append(f'- {TABN[s["tab"]]} {s["boat"]} 國內{s["leg"]} {s["date"][5:].replace("-", "/")}：{s["old"]} → {s["new"]}（{fmt(s["new_price"])}；{why}）')
    for line in rtlog.splitlines():
        if line.startswith('SWITCH'):
            sl.append('- 國際線 ' + line.replace('SWITCH from', '從').replace(' to ', ' 換成 ') + '（最便宜的可用同航空來回）')
    L += sl or ['- 無']
    L.append('')
    L.append('【各分頁每人總價】（國際線＋國內線＋船，由低到高）')
    for tab in KEEP:
        if tab not in after: continue
        bs = sorted(after[tab]['boats'].items(), key=lambda x: x[1]['total'])
        parts = []
        for n, b in bs:
            ob = before[tab]['boats'].get(n)
            d = b['total'] - ob['total'] if ob else 0
            parts.append(f'{n} {fmt(b["total"])}' + (f'（{"+" if d > 0 else ""}{fmt(d)}）' if abs(d) > 100 else ''))
        L.append(f'- {TABN[tab]}：' + '、'.join(parts))
    L.append('')
    L.append(f'網站：{pushed} https://c10213133.github.io/test/')
    if notes:
        L.append(''); L.append('備註：'); L += ['- ' + n for n in notes[:15]]
    return '\n'.join(L) + '\n'


def notify(rep):
    """Optional push: set NOTIFY_CMD in ~/lb/notify.env (reads report on stdin)."""
    f = LB + '/notify.env'
    if os.path.exists(f):
        cmd = open(f).read().strip()
        if cmd:
            subprocess.run(cmd, shell=True, input=rep, text=True, env=ENV)


if __name__ == '__main__':
    try:
        main()
    except BlockingIOError:
        log('another run in progress; exit')
    except Exception as ex:
        import traceback
        log('FAILED', traceback.format_exc())
        msg = f'船宿比價頁自動更新 {NOW.strftime("%m/%d %H:%M")} 失敗：{ex}\nlog: {LOG.name}\n'
        open(f'{LB}/reports/latest.txt', 'w').write(msg)
        notify(msg)
        sys.exit(1)
