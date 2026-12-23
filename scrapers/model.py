# Prints the page's data model (after all patches) as JSON. Run with cwd/sys.path = build dir.
import sys, json, os
B = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/lb/build')
sys.path.insert(0, B)
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()):
    import patch, patch2, patch3, patch4, patch_auto, patch_ny, patch_dj, data
out = {}
for tab, boats in data.BOATS.items():
    intl = data.INTL[tab]
    T = {'intl': [list(x) for x in intl], 'boats': {}}
    for b in boats:
        it = b.get('intl', intl)
        fl = [it[0]] + b['dom'] + [it[1]]
        ftot = sum(x[6] for x in fl)
        btot = sum(v for k, v in b['boatcost'] if isinstance(v, int))
        T['boats'][b['name']] = dict(dom=[list(x) for x in b['dom']], board=b.get('board'), off=b.get('off'),
                                     last=b.get('last'), left=b.get('left'), boat=b.get('boat'), cabin=b['boatcost'][0][1],
                                     ftot=ftot, btot=btot, total=ftot + btot)
    out[tab] = T
print(json.dumps(out, ensure_ascii=False))
