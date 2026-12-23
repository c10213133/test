# Keep only the tabs listed in keep_tabs.json (user 11-26: New Year + January). First kept tab is shown by default.
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
P = {'dec': '4', 'xmas': '1', 'ny': '2', 'jan': '3'}
F = os.path.join(HERE, 'keep_tabs.json')
if not os.path.exists(F): F = '/home/claude/work/keep_tabs.json'
KEEP = json.load(open(F))


def _drop_block(s, start_pat, tag):
    while True:
        i = s.find(start_pat)
        if i < 0: return s
        j, depth = i, 0
        for m in re.finditer(rf'<{tag}\b|</{tag}>', s[i:]):
            depth += 1 if m.group(0) != f'</{tag}>' else -1
            if depth == 0:
                j = i + m.end(); break
        k = s.rfind('\n', 0, i) + 1
        s = s[:k] + s[j:].lstrip(' ').lstrip('\n') if s[k:i].strip() == '' else s[:i] + s[j:]


def apply(s):
    keep = [P[t] for t in KEEP]
    for t, p in P.items():
        if p in keep: continue
        s = re.sub(rf'\s*<button role="tab"[^>]*data-t="{p}"[^>]*>.*?</button>', '', s)
        s = _drop_block(s, f'<div class="facts" data-p="{p}"', 'div')
        s = _drop_block(s, f'<nav class="jump" data-p="{p}"', 'nav')
        s = _drop_block(s, f'<div class="panel" data-p="{p}"', 'div')
    n = len(keep)
    s = s.replace('</style>', f'  .tabs{{grid-template-columns:repeat({n},minmax(0,240px))!important;justify-content:center}}\n</style>', 1)
    first = keep[0]
    s = re.sub(r'(<button role="tab" class="tab) on(")', r'\1\2', s)
    s = re.sub(r'aria-selected="true"', 'aria-selected="false"', s)
    s = re.sub(rf'(<button role="tab" class="tab)(" data-t="{first}" aria-selected=")false', r'\1 on\2true', s)
    for kind in ('div class="facts"', 'nav class="jump"', 'div class="panel"'):
        for p in keep:
            s = s.replace(f'<{kind} data-p="{p}">', f'<{kind} data-p="{p}" hidden>')
        s = s.replace(f'<{kind} data-p="{first}" hidden>', f'<{kind} data-p="{first}">')
    return s


def run(paths):
    for p in paths:
        if os.path.exists(p):
            t = apply(open(p).read())
            open(p, 'w').write(t)
