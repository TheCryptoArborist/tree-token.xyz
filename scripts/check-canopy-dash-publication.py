import sys
from playwright.sync_api import sync_playwright

origin = sys.argv[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in [390, 1280]:
        page = browser.new_page(viewport={"width": width, "height": 850})
        page.goto(origin + "/dapp/#canopy-draw", wait_until="domcontentloaded")
        page.wait_for_url("**/dapp/canopy-dash/", timeout=30000)
        page.get_by_role("heading", name="Daily leaderboard").wait_for()
        page.locator("#leaderNote").filter(has_text="UTC").wait_for()
        assert page.locator("#dash-badges li").count() == 3
        page.get_by_role("button", name="Start practice").click()
        page.locator("#cover").wait_for(state="hidden")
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
