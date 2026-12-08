"""Check the Earn filters, VICTORY swap disclosure and Stats on the actual release."""
import re
import sys
from playwright.sync_api import sync_playwright, expect

origin = sys.argv[1]
assert origin == "https://tree-token.xyz" or re.fullmatch(r"https://[a-f0-9]{24}--tree-token\.netlify\.app", origin)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width in (375, 1280):
        page = browser.new_page(viewport={"width": width, "height": 820})
        page.goto(origin + "/dapp/#earn-victory", wait_until="domcontentloaded")
        tabs = page.locator("#earnWorkspace .earn-workspace-heading + .earn-category-tabs")
        expect(tabs.get_by_role("tab")).to_have_count(4)
        for category in ("v2", "v3", "all", "victory"):
            tab = tabs.locator(f'[data-earn-tab="{category}"]')
            tab.click()
            expect(tab).to_have_attribute("aria-selected", "true")
        assert "53, 200, 255" in tab.evaluate("e => getComputedStyle(e).boxShadow")
        expect(page.locator(".earn-summary + .earn-kelpie-entry a")).to_have_attribute("href", "https://kelpie.network/earn?ref=crypto-arborist.sui")
        swap = page.locator(".earn-group-actions .victory-buy-toggle")
        frame = page.locator("#victoryBuyPanel iframe")
        expect(frame).to_have_count(0)
        swap.click()
        expect(frame).to_have_attribute("src", "https://dex.suidex.org/swap?from=SUI&to=VICTORY")
        swap.click()
        expect(frame).to_have_count(0)
        page.locator('.app-nav a[href="#stats"]').click()
        expect(page.locator("#victoryActivity [data-claimed]")).to_have_text(re.compile(r"[\d,.]+ VICTORY"), timeout=30000)
        print(f"Earn, VICTORY and Stats passed at {width}px", flush=True)
        page.close()
    browser.close()
