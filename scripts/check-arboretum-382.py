import sys
from playwright.sync_api import sync_playwright, expect
origin=sys.argv[1]
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width in (390, 1440):
        page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        assert page.goto(origin+"/",wait_until="domcontentloaded").ok
        banner=page.locator(".home-nftree-banner")
        toggle=banner.get_by_role("button",name="Learn about Arboretum")
        expect(toggle).to_be_visible()
        expect(banner.get_by_text("Coming soon",exact=True)).to_be_visible()
        expect(banner.get_by_role("link",name="Enter Arboretum")).to_have_count(0)
        expect(page.locator("#arboretum-home")).to_be_hidden()
        assert page.locator('a[href="/play/profile-studio/"]').count() > 0
        toggle.click()
        panel=page.locator("#arboretum-home")
        expect(panel).to_be_visible()
        panel.locator(".arb-more > summary").click()
        panel.get_by_text("Show all 20 tools").click()
        expect(panel.locator(".tool-index li:visible")).to_have_count(20)
        assert panel.locator('img').evaluate_all('(els)=>Promise.all(els.map(async x=>{await x.decode();return x.naturalWidth>0})).then(a=>a.every(Boolean))')
        assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
        assert page.goto(origin+"/play/",wait_until="domcontentloaded").ok
        expect(page.locator(".game-poster.poster--arboretum")).to_have_count(0)
        assert page.locator(".game-poster").count()>1
        assert page.goto(origin+"/dapp/canopy-dash/",wait_until="domcontentloaded").ok
        assert page.goto(origin+"/dapp/#swap",wait_until="domcontentloaded").ok
        page.goto(origin+"/dapp/#earn",wait_until="domcontentloaded")
        assert page.url==origin+"/dapp/#earn"
        expect(page.locator("body")).to_be_visible()
        print("Homepage, disclosure, catalog and routes verified at",width)
        page.close()
    browser.close()
