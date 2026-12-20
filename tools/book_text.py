"""Print a 5etools book section as plain text.  python dpr/tools/book_text.py xphb "Section name" [more names...]"""
import json, re, sys
sys.stdout.reconfigure(encoding="utf-8")
def tag(s):
    s = re.sub(r'\{@\w+ ([^}|]*)[^}]*\}', r'\1', s)
    return s
def render(e, d, out):
    if isinstance(e, str): out.append(tag(e)); return
    if isinstance(e, list):
        for v in e: render(v, d, out)
        return
    if not isinstance(e, dict): return
    t = e.get('type')
    if e.get('name'): out.append('\n' + '#' * min(d + 1, 6) + ' ' + tag(e['name']))
    if t == 'table':
        if e.get('caption'): out.append('TABLE: ' + tag(e['caption']))
        out.append(' | '.join(tag(str(c)) for c in e.get('colLabels', [])))
        for r in e.get('rows', []):
            cells = []
            for c in (r if isinstance(r, list) else r.get('row', [])):
                o = []; render(c, d, o); cells.append(' '.join(o))
            out.append(' | '.join(cells))
        return
    if t == 'list':
        for it in e.get('items', []):
            o = []; render(it, d, o); out.append('- ' + ' '.join(o))
        return
    if t == 'item':
        out.append((tag(e.get('name', '')) + ' ' if 'entries' not in e else ''))
    for k in ('entries', 'entry', 'items'):
        if k in e: render(e[k], d + 1, out)
def find(e, name):
    if isinstance(e, dict):
        if e.get('name') == name: yield e
        for v in e.values(): yield from find(v, name)
    elif isinstance(e, list):
        for v in e: yield from find(v, name)
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))   # the 5etools folder above dpr/
b = json.load(open(os.path.join(ROOT, 'data', 'book', f'book-{sys.argv[1]}.json'), encoding='utf-8'))['bookData']
for n in sys.argv[2:]:
    for sec in find(b, n):
        out = []; render(sec, 0, out); print('\n'.join(x for x in out if x.strip())); break
