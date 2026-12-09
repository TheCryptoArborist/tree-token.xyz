import sys
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright

origin = sys.argv[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [390, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 850}, has_touch=width == 390, is_mobile=width == 390)
        page.set_default_timeout(30000)
        page.goto(origin + "/dapp/#earn", wait_until="domcontentloaded")
        nav_entry = page.locator('.app-nav a[href="/dapp/canopy-dash/"]')
        nav_entry.get_by_text("Win Crypto", exact=True).wait_for()
        with page.expect_response(lambda r: "/api/canopy-dash?action=leaderboard" in r.url and r.ok, timeout=60000) as board_response:
            nav_entry.click()
        page.wait_for_url("**/dapp/canopy-dash/", timeout=30000)
        if width == 390:
            for mobile_width in [320, 375, 390, 430, 760]:
                page.set_viewport_size({"width": mobile_width, "height": 850})
                assert page.locator(".app-nav").evaluate("""nav => {
                    const links = [...nav.querySelectorAll("a")];
                    const rows = new Map();
                    if (links.length !== 8 || nav.scrollWidth > nav.clientWidth) return false;
                    for (const link of links) {
                        const box = link.getBoundingClientRect();
                        const row = Math.round(box.top);
                        rows.set(row, (rows.get(row) || 0) + 1);
                        const range = document.createRange();
                        range.selectNodeContents(link.querySelector("b"));
                        if (box.left < -1 || box.right > innerWidth + 1 || box.height < 44) return false;
                        for (const rect of range.getClientRects()) {
                            if (rect.left < box.left - 1 || rect.right > box.right + 1
                                || rect.top < box.top - 1 || rect.bottom > box.bottom + 1) return false;
                        }
                    }
                    return rows.size === 2 && [...rows.values()].every(count => count === 4);
                }"""), f"Overlapping or clipped mobile tabs at {mobile_width}px"
            page.set_viewport_size({"width": width, "height": 850})
        assert page.locator("#buyDigest, #receiptForm, #rescanBuy, #verifyBuy").count() == 0
        assert page.title().startswith("Win Crypto")
        assert page.locator(".app-nav [aria-current=page] b").text_content() == "Win Crypto"
        page.get_by_role("heading", name="Buy $5 or more of TREE to unlock your ranked run.").wait_for()
        assert page.locator("#tokens b").all_text_contents() == ["SUI","USDC","wBTC","VICTORY","SUITRUMP","XAUM"]
        page.wait_for_function("Array.from(document.querySelectorAll('#tokens img')).every(img=>img.complete && img.naturalWidth>0)")
        assert page.get_by_role("link",name="Explore TREE Earn").first.get_attribute("href")=="/dapp/#earn"
        page.locator("#contest").click()
        sheet = page.get_by_role("dialog", name="Share Canopy Dash")
        assert sheet.is_visible()
        page.wait_for_function("document.querySelector('#shareArt').naturalWidth === 1200 && document.querySelector('#shareArt').naturalHeight === 722")
        assert "Buy $5 or more of TREE to unlock your ranked run" in sheet.locator("#shareText").inner_text()
        assert sheet.get_by_text("Download image").is_visible()
        card_url = "https://tree-token.xyz/dapp/canopy-dash/canopy-dash-share.jpg"
        assert page.locator('meta[property="og:image"]').get_attribute("content") == card_url
        assert page.locator('meta[name="twitter:image"]').get_attribute("content") == card_url
        assert sheet.evaluate("d => d.scrollWidth <= d.clientWidth")
        # Keep automatic browser checks independent of OS clipboard permission prompts.
        page.evaluate("Object.defineProperty(navigator, 'clipboard', {configurable:true, value:undefined})")
        sheet.locator("#x").click()
        assert sheet.locator("#xSteps").is_visible()
        assert "image" in sheet.locator("#xNote").inner_text().lower()
        assert sheet.locator("#downloadArt").get_attribute("download") == "Canopy-Dash.png"
        for target in ["#openX", "#tg"]:
            query = urlsplit(sheet.locator(target).get_attribute("href")).query
            assert "+" not in query and "%20" in query
            payload = parse_qs(query)
            assert payload["text"] == [sheet.locator("#shareText").inner_text()]
            assert payload["url"] == ["https://tree-token.xyz/dapp/canopy-dash/"]
            assert "Buy $5 or more of TREE" in payload["text"][0]
            assert board_response.value.json()["prize"]["label"] in payload["text"][0]
        sheet.get_by_role("button", name="Close").click()
        assert not sheet.is_visible()
        if width == 1280:
            for desktop_width in [1081,1280,1519]:
                page.set_viewport_size({"width":desktop_width,"height":850})
                assert page.locator(".app-nav b").evaluate_all("""labels=>labels.every((b,i)=>!i || b.getBoundingClientRect().left>labels[i-1].getBoundingClientRect().right)""")
        prize = board_response.value.json()["prize"]["label"]
        page.get_by_text(prize, exact=True).first.wait_for()
        timer = page.get_by_role("timer")
        timer.wait_for(state="visible")
        page.wait_for_function(r"/^\d{2}:\d{2}:\d{2}$/.test(document.querySelector('#roundClock').textContent)")
        page.wait_for_function("first => document.querySelector('#roundClock').textContent !== first", arg=timer.inner_text(), timeout=5000)
        page.wait_for_function("document.querySelector('img.runner').naturalWidth > 300")
        page.wait_for_function("document.querySelectorAll('#dash-badges img').length === 3 && [...document.querySelectorAll('#dash-badges img')].every(im => im.naturalWidth > 190)")
        assert page.locator("#dash-badges strong").all_inner_texts() == ["Starting Blocks","Grove Sprinter","Canopy Finisher"]
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("heading", name="Daily leaderboard").wait_for()
        page.locator("#leaderNote").filter(has_text="UTC").wait_for()
        assert page.locator("#dash-badges li").count() == 3
        buy_tree = page.locator("#review").get_by_role("link", name="Buy TREE", exact=True)
        assert buy_tree.is_visible() and buy_tree.get_attribute("href") == "/dapp/#swap"
        assert buy_tree.get_attribute("aria-describedby") == "nextRunCost"
        assert page.locator(".buy-progress #nextRunCost").is_hidden()
        buy_tree.click()
        page.wait_for_url(origin + "/dapp/#swap")
        page.locator("#swap #buyDirection").wait_for(state="visible")
        assert page.locator("#swap #buyDirection").get_attribute("aria-pressed") == "true"
        assert page.locator("#inputSymbol").inner_text() == "SUI"
        assert page.locator("#outputSymbol").inner_text() == "TREE"
        page.locator('.app-nav a[href="/dapp/canopy-dash/"]').click()
        page.wait_for_url(origin + "/dapp/canopy-dash/")
        page.locator("#entryPractice").click()
        page.locator("#cover").wait_for(state="hidden")
        page.wait_for_function("Number(document.getElementById('clock').textContent) < 30")
        page.locator("#shift").click()
        assert page.locator("#status").inner_text() == "Hedges shifted."
        page.get_by_role("link", name="Questionnaire history and previous claims", exact=False).click()
        page.get_by_role("heading", name="Questionnaire history & claims").wait_for()
        assert not page.locator("#knowledgeTrialStartCard").is_visible()
        assert page.locator("#knowledgeRecentRounds").is_visible()
        assert page.locator('.app-nav a[href="/dapp/canopy-dash/"]').count() == 1
        page.goto(origin + "/play/#badges", wait_until="domcontentloaded")
        page.get_by_role("heading", name="Canopy Dash achievements").wait_for()
        assert page.locator("#growth-badges-panel .dash-badge-list li").count() == 3
        page.goto(origin + "/play/profile-studio/", wait_until="domcontentloaded")
        guardian = page.get_by_role("button", name="Canopy Finisher · Canopy Dash")
        guardian.wait_for(state="attached")
        assert guardian.is_disabled()
        page.close()
    response = browser.new_context().request.get(origin + "/api/canopy-dash?action=config")
    assert response.ok and isinstance(response.json().get("entries"), bool)
    browser.close()
