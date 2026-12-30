"""Check the offline dashboard, its filters, dialogs, and CSV exports in Chromium."""
import csv
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from shutil import which

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def export(page):
    with page.expect_download() as download:
        page.click('#download')
    with download.value.path().open(encoding='utf-8') as f:
        return list(csv.DictReader(f))


def run(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 900})
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    expect(page.locator('.kpi strong').first).to_have_text('992,943')
    for city in ('JC','HB',''):
        page.select_option('#city', city)
        for quarter in ('1','2','3','4','0'):
            page.select_option('#quarter',quarter)
            expect(page.locator('.heat button')).to_have_count(168)
            expect(page.locator('.point')).to_have_count(3 if quarter != '0' else 12)
            assert page.evaluate('document.body.scrollWidth <= innerWidth')
    page.click('[data-metric="daily"]')
    page.locator('.point').first.focus()
    expect(page.locator('#tooltip')).to_contain_text('Daily average')
    page.locator('.heat button').first.focus()
    page.keyboard.press('ArrowRight')
    expect(page.locator('#tooltip')).to_contain_text('1 am')
    page.click('.leaders button:first-child')
    expect(page.locator('dialog')).to_contain_text('44,904')
    page.keyboard.press('Escape')
    page.select_option('#city','JC')
    page.select_option('#quarter','4')
    rows = export(page)
    assert len(rows) == 6 and sum(int(r['rides']) for r in rows[:3]) == 121088
    page.click('nav a[href="#stations"]')
    page.fill('input','JC009')
    expect(page.locator('tbody tr')).to_have_count(1)
    row, = export(page)
    assert row['id']=='JC009' and int(row['draw'])==612
    page.click('[data-period="PM"]')
    page.select_option('#sort','gain')
    page.fill('input','nonsense')
    expect(page.locator('#download')).to_be_disabled()
    page.fill('input','Hamilton Park')
    page.click('td button')
    expect(page.locator('dialog')).to_contain_text('JC009')
    page.click('#close')
    page.click('nav a[href="#test"]')
    expect(page.locator('.finding')).to_contain_text('+8.8%')
    expect(page.locator('.size')).to_have_count(4)
    assert len(export(page))==66
    page.click('#notes')
    expect(page.locator('dialog')).to_contain_text('992,943')
    assert page.evaluate('document.body.scrollWidth <= innerWidth')
    assert not errors, errors
    page.close()
    print(f'Passed at {width}px')


if __name__ == '__main__':
    handler = partial(SimpleHTTPRequestHandler, directory=ROOT/'web')
    server = ThreadingHTTPServer(('127.0.0.1',0),handler)
    Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which('chromium'))
        for width in (1440,390):
            run(browser,width)
        browser.close()
    server.shutdown()
