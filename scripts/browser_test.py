"""Browser smoke tests against the production build and calculated metrics."""

from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url = os.getenv("RETAIL_URL", "http://127.0.0.1:3000/")
out = Path("docs/screenshots")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 1024})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)

    def ready():
        page.locator("article .panel:not(.blank)").last.wait_for()
        page.locator("article button.primary").first.wait_for()
        page.wait_for_function(
            "!document.querySelector('article button.primary').disabled"
        )
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(400)
        assert not page.locator("[role=alert]").count(), page.locator(
            "article"
        ).inner_text()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    links = page.locator("nav a").all()
    assert len(links) == 14
    routes = []
    for a in links:
        slug = a.get_attribute("href")[1:]
        routes.append(slug)
        a.click()
        ready()
        print("desktop", slug, flush=True)
        if slug in ["overview", "forecast", "customer", "simulate", "cohorts"]:
            page.screenshot(path=out / f"{slug}.png")
        if slug == "overview":
            assert "£9,350,947" in page.inner_text("article")
            with page.expect_download() as download:
                page.get_by_text("Export CSV").click()
            assert (
                len(download.value.path().read_text(encoding="utf-8").splitlines())
                == 13
            )
            page.get_by_label("Country", exact=True).select_option("Germany")
            ready()
            assert "£9,350,947" not in page.inner_text("article")
            page.get_by_text("Reset", exact=True).click()
            ready()
        if slug == "customer":
            page.get_by_label("Customer ID").fill("12346")
            page.get_by_text("Find buyer").click()
            ready()
            assert "Hibernating" in page.inner_text("article")
        if slug == "simulate":
            page.get_by_label("Strategy").select_option("Champions")
            ready()
            assert "889 eligible" in page.inner_text("article")
        if slug == "basket":
            page.get_by_label("Basket product").select_option("23171")
            ready()
            assert "REGENCY TEA PLATE GREEN" in page.inner_text("article")
    page.set_viewport_size({"width": 390, "height": 844})
    for slug in routes:
        page.goto(url + "#" + slug)
        page.wait_for_timeout(180)
        ready()
        print("mobile", slug, flush=True)
        if slug == "overview":
            page.screenshot(path=out / "mobile.png")
    assert not errors, errors
    browser.close()
    print("Desktop and mobile checks passed.")
