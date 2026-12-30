"""Bundle the dashboard and its local dependencies into a portable HTML file."""
from base64 import b64encode
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'


def data_uri(path, mime):
    encoded = b64encode((WEB/path).read_bytes()).decode('ascii')
    return f'data:{mime};base64,{encoded}'


def bundle():
    html = (WEB/'index.html').read_text(encoding='utf-8')
    css = (WEB/'style.css').read_text(encoding='utf-8')
    font = data_uri('fonts/dm-sans.woff2', 'font/woff2')
    css = css.replace('fonts/dm-sans.woff2', font)
    license_text = (WEB/'fonts/OFL.txt').read_text(encoding='utf-8')
    html = html.replace('mark.svg', data_uri('mark.svg', 'image/svg+xml'))
    html = html.replace('<link rel="stylesheet" href="style.css" />',
                        f'<style>/* {license_text} */\n{css}</style>')
    for path in ('data/network.js','app.js'):
        script = (WEB/path).read_text(encoding='utf-8').replace('</script', r'<\/script')
        html = html.replace(f'<script defer src="{path}"></script>', '')
        html = html.replace('</body>',f'<script>{script}</script>\n</body>')
    return html


if __name__ == '__main__':
    (ROOT/'DockShift.html').write_text(bundle(), encoding='utf-8')
