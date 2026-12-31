"""Writes the list of parts the street needs first into index.html, so a phone fetches them side by side: python3 tools/parts.py"""
import os, re, gzip
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); seen = []
def walk(f):
    if f in seen: return
    seen.append(f); s = open(f).read()
    for m in re.finditer(r"""(?:^|[;\n}])\s*(?:import|export)\s*(?:[^'"();]*?from\s*)?['"]([^'"]+)['"]""", s):
        u = m.group(1); walk('vendor/three.module.min.js' if u == 'three' else os.path.normpath(os.path.join(os.path.dirname(f), u)))
walk('main.js'); walk('boutique/people.js')
def line(f): return f'<link rel="modulepreload" href="{f}" data-k="{max(1, len(gzip.compress(open(f, "rb").read())) // 1024)}">'
s = open('index.html').read(); s = re.sub(r'<!-- parts -->.*?<!-- /parts -->', lambda m: '<!-- parts -->\n' + '\n'.join(map(line, seen)) + '\n<!-- /parts -->', s, flags=re.S); open('index.html', 'w').write(s); print(len(seen), 'parts'); print(' '.join(seen))
