"""Check the Earn filters, native VICTORY purchase and Stats on the actual release."""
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
        tools = page.locator("#victoryBuyPanel .victory-buy-tools")
        heading = tools.locator("strong")
        expect(heading).to_have_text("Buy VICTORY with SUI")
        assert heading.evaluate("""async heading => {
            const style = getComputedStyle(heading, '::before');
            const url = new URL('/assets/victory-token.png', location.origin).href;
            if (style.backgroundImage !== 'url("' + url + '")' ||
                style.width !== '24px' || style.height !== '24px') return false;
            const image = new Image();
            image.src = url;
            await image.decode();
            const title = heading.getBoundingClientRect();
            const link = heading.parentElement.querySelector('a').getBoundingClientRect();
            const panel = heading.closest('#victoryBuyPanel').getBoundingClientRect();
            return image.naturalWidth === 128 && panel.left >= 0 && panel.right <= innerWidth &&
                (title.right <= link.left || title.bottom <= link.top);
        }""")
        print(f"VICTORY purchase icon verified at {width}px", flush=True)
        form = page.locator("#victoryBuyPanel form")
        expect(frame).to_have_count(0)
        connect = form.get_by_role("button", name="Connect wallet")
        expect(connect).to_be_visible()
        connect.click()
        picker = page.locator("#treeWalletDialog")
        expect(picker).to_be_visible()
        if width == 1280:
            slush = picker.locator("button.is-slush").first
            expect(slush).to_be_visible(timeout=60000)
            with page.expect_popup(timeout=30000) as popup:
                slush.click()
            popup.value.wait_for_url("https://my.slush.app/dapp-request**", wait_until="commit", timeout=45000)
            popup.value.close()
            print("Slush web request reached from TREE", flush=True)
        picker.locator(".tree-wallet-close").click()
        if width == 1280:
            # Use a funded public address only for simulation. The signer must never run.
            page.evaluate("""() => {
                window.playerAddress = '0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6';
                window.signAndExecuteTransactionBlock = () => {
                    window.unexpectedWalletRequest = true;
                    throw Error('Unsigned browser check reached the wallet');
                };
            }""")
            form.locator("input").fill("0.01")
            form.locator("button").click()
            review = page.locator(".tree-review-dialog")
            try:
                expect(review).to_be_visible(timeout=90000)
            except AssertionError:
                print("Quote status:", form.locator("[role=status]").inner_text(), flush=True)
                raise
            expect(review).to_contain_text("Minimum receipt (1% slippage)")
            expect(review).to_contain_text("0.01 SUI plus network gas")
            review.get_by_role("button", name="Cancel").click()
            expect(form.locator("[role=status]")).to_have_text("Purchase cancelled.")
            assert not page.evaluate("Boolean(window.unexpectedWalletRequest)")
            page.evaluate("window.playerAddress = null")
            print("Protected mainnet purchase quote reviewed and cancelled before signing", flush=True)
        swap.click()
        expect(frame).to_have_count(0)
        page.locator('.app-nav a[href="#stats"]').click()
        expect(page.locator("#victoryActivity [data-claimed]")).to_have_text(re.compile(r"[\d,.]+ VICTORY"), timeout=30000)
        print(f"Earn, VICTORY and Stats passed at {width}px", flush=True)
        page.close()
    browser.close()
