"""Check the homepage and both deposit choices without connecting a wallet."""
import re
import sys
from playwright.sync_api import sync_playwright, expect

origin = sys.argv[1]
assert origin == "https://tree-token.xyz" or re.fullmatch(r"https://[a-f0-9]{24}--tree-token\.netlify\.app", origin)
referral = "https://kelpie.network/earn?ref=crypto-arborist.sui"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width in (375, 1280):
        page = browser.new_page(viewport={"width": width, "height": 840})
        page.set_default_timeout(30000)
        page.goto(origin, wait_until="domcontentloaded")
        expect(page.locator(".simple-hero-actions strong")).to_have_text(
            ["Swap TREE", "Enter TREE Arcade", "Get an NFTree", "NFTree Rewards"])
        for selector, target in [(".simple-launch-app", "swap"), (".stats-group", "stats"),
                                 (".owners-group", "leaderboard"), (".utility-trade", "earn")]:
            expect(page.locator(selector)).to_have_attribute("href", "/dapp/#" + target)
        expect(page.locator(".home-earn-panel .kelpie-earn-option a")).to_have_attribute("href", referral)
        expect(page.locator(".homepage-market-links [data-home-market]")).to_have_count(5)
        page.goto(origin + "/dapp/#earn", wait_until="domcontentloaded")
        expect(page.locator(".earn-kelpie-entry a")).to_have_attribute("href", referral)
        expect(page.locator(".app-nav a")).to_have_count(7)
        expect(page.locator('.app-nav a[href="#leaderboard"] b')).to_have_text("Top 50 Holders")
        for kind in ("v2", "v3"):
            page.locator("#earnAddPosition").click()
            page.locator(f'#earnExplore [data-earn-open="{kind}"]').click()
            if kind == "v3":
                mode = page.locator("#earnV3DepositMode")
                expect(mode).to_have_value("both")
                expect(page.locator("#earnV3PairSui")).to_be_visible()
                mode.select_option("zap")
                expect(page.locator("#earnV3ZapAmount")).to_be_visible()
                mode.select_option("both")
                expect(page.locator("#earnV3PairTree")).to_be_visible()
            else:
                expect(page.locator("#earnV2ZapPanel")).to_be_visible()
                page.locator("#earnV2ModeZap").click()
                expect(page.locator("#earnV2ZapModePanel")).to_be_visible()
                page.locator("#earnV2ModeBoth").click()
                expect(page.locator("#earnV2AddBothPanel")).to_be_visible()
            page.locator("#earnBackToPositions").click()
        print(f"Homepage, Earn and position controls passed at {width}px", flush=True)
        page.close()
    browser.close()
