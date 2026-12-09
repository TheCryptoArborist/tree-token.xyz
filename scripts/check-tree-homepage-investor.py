import sys
from playwright.sync_api import sync_playwright

origin = sys.argv[1]
targets = {
    "Buy / Swap TREE": "/dapp/#swap",
    "Earn Rewards": "/dapp/#earn",
    "TREE Arcade": "/play/",
    "Win Crypto": "/dapp/canopy-dash/",
}
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width in (320, 375, 390, 1280):
        page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
        page.set_default_timeout(30000)
        response = page.goto(origin + "/", wait_until="domcontentloaded")
        assert response and response.ok
        hero = page.locator(".simple-hero")
        hero.get_by_role("heading", name="Earn. Play. Grow.", exact=True).wait_for()
        assert "More than a token." in hero.locator(".simple-tagline").inner_text()
        assert hero.locator(".simple-hero-actions strong").all_text_contents() == list(targets)
        for name, href in targets.items():
            assert hero.locator(".simple-hero-actions").get_by_role("link", name=name).get_attribute("href") == href
        assert hero.locator("video.simple-hero-video").count() == 1
        assert page.locator(".home-nftree-banner a[href='/rewards/']").count() == 1
        assert hero.locator("[data-home-market]").count() == 5
        assert hero.locator(".home-price-change [data-home-market='priceChange24h']").count() == 1
        assert hero.locator(".burn-group").get_attribute("href") == "/dapp/#removed"
        assert hero.locator(".owners-group").get_attribute("href") == "/dapp/#leaderboard"
        earn = hero.locator('.simple-hero-actions a[href="/dapp/#earn"]')
        subtitle = earn.locator("small")
        assert subtitle.is_visible()
        assert subtitle.inner_text() == "Liquidity fees & VICTORY reward tokens"
        assert subtitle.evaluate("""label => {
            const bounds = label.closest('a').getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(label);
            const lines = [...range.getClientRects()];
            return lines.length > 0 && lines.every(line =>
                line.left >= bounds.left && line.right <= bounds.right &&
                line.top >= bounds.top && line.bottom <= bounds.bottom);
        }"""), f"Earn subtitle clipped at {width}px"
        assert hero.evaluate("""h => {
            const bounds = h.getBoundingClientRect();
            const actions = h.querySelector('.simple-hero-actions').getBoundingClientRect();
            const art = h.querySelector('.simple-hero-visual').getBoundingClientRect();
            return bounds.width <= innerWidth &&
                (innerWidth > 780 || actions.bottom <= art.top + 1) &&
                [...h.querySelectorAll('.simple-destination-copy strong,.simple-destination-copy small')]
                    .every(node => node.scrollWidth <= node.clientWidth + 1);
        }""")
        print(f"Earn Rewards subtitle and layout verified at {width}px")
        page.close()
    browser.close()
