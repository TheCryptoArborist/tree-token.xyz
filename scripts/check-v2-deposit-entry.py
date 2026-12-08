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
        # Exercise the wallet-balance presentation without signing or invoking a stake.
        wallet_stake = page.get_by_role('button', name='Stake all wallet V2 LP', include_hidden=True)
        expect(wallet_stake).to_have_count(1)
        assert wallet_stake.evaluate("""button => {
            const wallet = document.body.dataset.earnWallet;
            const disabled = button.disabled;
            document.body.dataset.earnWallet = 'connected';
            button.disabled = false;
            const rect = button.getBoundingClientRect();
            const summary = document.querySelector('#earnWorkspace .earn-summary').getBoundingClientRect();
            document.body.dataset.earnWallet = wallet;
            button.disabled = disabled;
            return rect.bottom <= summary.top && rect.width >= 44 && rect.height >= 44;
        }""")
        action.click()
        sui = page.locator('#earnV2AddSuiAmount')
        tree = page.locator('#earnV2AddTreeAmount')
        restart = page.get_by_role('button', name='Start a new deposit')
        if phase == "ready":
            expect(restart).to_be_visible(timeout=60000)
            expect(restart).to_have_class(re.compile(r"\bgold\b"))
            previous = page.get_by_role('button', name='View previous deposit to stake LP')
            expect(previous).to_be_visible()
            assert page.locator('#earnV2AddStakeAction').evaluate("""button =>
                Boolean(button.compareDocumentPosition(document.getElementById('earnV2AddSuiAmount'))
                  & Node.DOCUMENT_POSITION_FOLLOWING)""")
            # Take one layout snapshot. Earn can scroll as the wallet balance renders.
            page.wait_for_function("""() => {
                const panel = document.getElementById('earnV2AddBothPanel');
                const heading = panel.querySelector('h3').getBoundingClientRect();
                const previous = panel.querySelector('#earnV2AddPrevious').getBoundingClientRect();
                const restart = panel.querySelector('#earnV2AddNew').getBoundingClientRect();
                const label = panel.querySelector('label[for="earnV2AddSuiAmount"]').getBoundingClientRect();
                return heading.bottom <= previous.top && previous.bottom <= restart.top
                    && restart.height >= 44 && restart.bottom <= label.top;
            }""")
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
