"""Exercise a returning holder's V2 form using isolated browser storage and no signer."""
import re
import sys
from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1]
assert origin == "https://tree-token.xyz" or re.fullmatch(r"https://[a-f0-9]{24}--tree-token\.netlify\.app", origin)

with sync_playwright() as driver:
    browser = driver.chromium.launch()
    for width, phase in [(390, "ready"), (1280, "ready"), (390, "pending")]:
        page = browser.new_page(viewport={"width": width, "height": 850}, has_touch=width == 390, is_mobile=width == 390)
        page.set_default_timeout(45000)
        page.goto(origin + "/dapp/#earn-v2", wait_until="domcontentloaded")
        action = page.locator('.earn-group-actions [data-earn-open="v2"]')
        expect(action).to_be_visible(timeout=45000)
        page.evaluate("""phase => {
            const owner = '0x' + '1'.repeat(64);
            const digest = 'A'.repeat(44);
            const quote = {owner, token: 'SUI', amountRaw: '1000000000', suiRaw: '1000000000',
                treeRaw: '1000000', minSuiRaw: '990000000', minTreeRaw: '990000', expectedLpRaw: '100',
                deadline: '4500000000', slippageBps: 100, capturedAt: 1, expiresAt: 2};
            localStorage.setItem('tree:v2:add-both:v1:' + owner, JSON.stringify({version: 1, owner,
                operation: 'add', phase, digest, depositDigest: phase === 'ready' ? digest : null, quote}));
            window.playerAddress = owner;
            window.testSignCalls = 0;
            window.signAndExecuteTransactionBlock = () => { window.testSignCalls++; throw Error('Unexpected signing'); };
            window.dispatchEvent(new CustomEvent('tree:wallet-changed'));
        }""", phase)
        action.click()
        sui = page.locator('#earnV2AddSuiAmount')
        tree = page.locator('#earnV2AddTreeAmount')
        restart = page.get_by_role('button', name='Start a new deposit')
        if phase == "ready":
            expect(restart).to_be_visible(timeout=60000)
            expect(restart).to_have_class(re.compile(r"\bgold\b"))
            expect(page.locator('#earnV2AddAction')).to_have_text('View previous deposit')
            heading = page.get_by_role('heading', name='Add SUI + TREE').bounding_box()
            button = restart.bounding_box()
            label = page.locator('label[for="earnV2AddSuiAmount"]').bounding_box()
            assert heading['y'] + heading['height'] <= button['y']
            assert button['height'] >= 44 and button['y'] + button['height'] <= label['y']
            expect(sui).to_be_enabled()
            expect(tree).to_be_enabled()
            sui.tap() if width == 390 else sui.click()
            page.keyboard.type('1')
            expect(sui).to_be_focused()
            expect(sui).to_have_value('1')
            expect(page.locator('#earnV2AddAction')).to_have_text("Add liquidity")
            row = sui.locator('..')
            if width == 390:
                row.tap(position={"x": 3, "y": 3})
            else:
                row.click(position={"x": 3, "y": 3})
            page.keyboard.press('End')
            page.keyboard.type('0')
            expect(sui).to_have_value('10')
            symbol = tree.locator('..').locator('span')
            symbol.tap() if width == 390 else symbol.click()
            expect(tree).to_be_focused()
            page.keyboard.press('ControlOrMeta+a')
            page.keyboard.type('10')
            expect(tree).to_have_value('10')
            tree.fill('')
            restart.click()
            expect(sui).to_be_focused()
            expect(sui).to_have_value('')
            expect(restart).to_be_hidden()
            expect(page.locator('#earnV2AddAction')).to_have_text('Add liquidity')
        else:
            expect(sui).to_be_disabled(timeout=60000)
            expect(tree).to_be_disabled()
            expect(restart).to_be_hidden()
            expect(page.locator('#earnV2AddAction')).to_have_text("Check transaction status")
        assert page.evaluate('window.testSignCalls') == 0
        print(f"{origin}: {phase} V2 deposit entry passed at {width}px", flush=True)
        page.close()
    browser.close()
