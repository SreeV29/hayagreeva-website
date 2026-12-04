"""Build the HyperKool site: wraps every src/pages/*.html in src/layout.html and writes public/.

Usage:  python build.py
Each page starts with a header comment:
    <!--
    title: Page title
    description: Meta description
    scripts: reels          (optional, space separated: extra assets/<name>.js files)
    -->
"""
import hashlib, pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent
SRC, OUT = ROOT / 'src', ROOT / 'public'

NAV = [  # (page file, label)
    ('custom-plates.html', 'Custom Plates'),
    ('products.html', 'Products'),
    ('cooling-as-a-service.html', 'Cooling as a Service'),
    ('performance.html', 'Performance'),
    ('technology.html', 'Technology'),
    ('faq.html', 'FAQ'),
    ('contact.html', 'Contact'),
]
HEAD = re.compile(r'\A<!--\s*(.*?)-->\s*', re.S)


def nav(current):
    rows = []
    for href, label in NAV:
        on = href == current
        rows.append(f'      <a href="{href}"' + (' class="is-active" aria-current="page"' if on else '') + f'>{label}</a>')
    return '\n'.join(rows)


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(SRC / 'assets', OUT / 'assets')
    shutil.copytree(SRC / 'admin', OUT / 'admin')
    v = hashlib.sha1(b''.join(p.read_bytes() for p in sorted((SRC / 'assets').glob('*.[cj]s*')))).hexdigest()[:8]
    v += hashlib.sha1(b''.join(p.read_bytes() for p in sorted((SRC / 'admin').glob('*')))).hexdigest()[:4]
    admin = OUT / 'admin' / 'index.html'
    admin.write_text(admin.read_text(encoding='utf-8').replace('{{v}}', v), encoding='utf-8', newline='\n')
    print('built admin/index.html')
    layout = (SRC / 'layout.html').read_text(encoding='utf-8')
    for page in sorted((SRC / 'pages').glob('*.html')):
        text = page.read_text(encoding='utf-8')
        m = HEAD.match(text)
        meta = dict(line.split(':', 1) for line in m.group(1).strip().splitlines() if ':' in line)
        meta = {k.strip(): val.strip() for k, val in meta.items()}
        scripts = ''.join(f'\n<script src="assets/{s}.js?v={v}"></script>' for s in meta.get('scripts', '').split())
        html = layout
        for key, value in {'title': meta['title'], 'description': meta['description'], 'slug': page.stem,
                           'nav': nav(page.name), 'scripts': scripts, 'v': v, 'content': text[m.end():].rstrip()}.items():
            html = html.replace('{{' + key + '}}', value)
        if page.name == 'index.html':  # home carries its own upload form
            html = html.replace('href="custom-plates.html#submit"', 'href="#submit"')
        (OUT / page.name).write_text(html, encoding='utf-8', newline='\n')
        print('built', page.name)


if __name__ == '__main__':
    main()
