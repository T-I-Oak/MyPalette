const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { installBuiltAssetRoutes } = require('../lib/builtAssetRoutes.cjs');
const { version } = require('../../package.json');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    try {
        fs.mkdirSync('tmp_game_context_menu', { recursive: true });
        for (const reducedMotion of ['reduce', 'no-preference']) {
            const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, hasTouch: true, reducedMotion });
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await installBuiltAssetRoutes(page, base);
            if (process.env.MYPALETTE_VERIFY_DIST !== '1') {
                await page.route('**/src/main.js', async route => {
                    const response = await route.fetch();
                    const body = await response.text();
                    await route.fulfill({ response, body: body + `
window.contextLayout = layoutScreen;
window.finishContextGame = async () => {
    const game = activeGame.session.game, state = game.state;
    const {emptyRecords,recordResultDetails}=await import('./game/personalRecords.js');
    const result={day: state.day, fame: state.fame, shipped: state.shipped, journal: game.journal.snapshot(), definitions: game.definitions};
    result.representativePaintings=recordResultDetails(emptyRecords(),result).entry.paintings;
    return resultScreen.show(result);
};` });
                });
            }
            await page.goto(base);
            await page.getByRole('button', { name: 'ゲーム開始', exact: true }).waitFor();
            assert.match(await page.locator('.TitleMetadata').textContent(), new RegExp(`v${version.replaceAll('.', '\\.')}$`));
            const check = async selector => {
                const nodes = page.locator(selector);
                assert.ok(await nodes.count(), selector);
                for (const node of await nodes.all()) {
                    const state = await node.evaluate(node => {
                        const dispatch = type => {
                            const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
                            node.dispatchEvent(event);
                            return event.defaultPrevented;
                        };
                        const style = getComputedStyle(node);
                        return { menu: dispatch('contextmenu'), drag: dispatch('dragstart'),
                            select: style.webkitUserSelect || style.userSelect, callout: style.webkitTouchCallout };
                    });
                    assert.equal(state.menu, true, selector);
                    assert.equal(state.drag, true, selector);
                    assert.equal(state.select, 'none', selector);
                }
            };
            await check('.TitleSign img, .TitleMenuButton, .TitleMetadata a');
            await page.evaluate(() => {
                window.contextEvents = [];
                document.body.addEventListener('contextmenu', event => window.contextEvents.push(event.defaultPrevented));
            });
            await page.locator('.TitleSign img').click({ button: 'right' });
            assert.deepEqual(await page.evaluate(() => window.contextEvents), [true]);
            await page.evaluate(() => {
                const notice = document.querySelector('.TitleNotice'); notice.textContent = 'コピー確認';
                const input = document.createElement('textarea'); input.id = 'context-input';
                document.querySelector('main').append(input);
                const editable = document.createElement('div'); editable.contentEditable = 'true';
                editable.id = 'context-editable'; editable.innerHTML = '<span>編集</span>';
                document.querySelector('main').append(editable);
                const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.id = 'context-checkbox';
                document.querySelector('main').append(checkbox);
            });
            for (const selector of ['.TitleNotice', '#context-input', '#context-editable span']) {
                assert.deepEqual(await page.locator(selector).evaluate(node => {
                    const event = new Event('contextmenu', { bubbles: true, cancelable: true });
                    node.dispatchEvent(event);
                    return [event.defaultPrevented, getComputedStyle(node).webkitUserSelect];
                }), [false, 'text']);
            }
            await page.locator('#context-input').fill('入力と貼り付け');
            await page.locator('#context-input').press('ControlOrMeta+a');
            await page.locator('#context-input').press('ControlOrMeta+c');
            await page.locator('#context-input').fill('');
            await page.locator('#context-input').press('ControlOrMeta+v');
            assert.equal(await page.locator('#context-input').inputValue(), '入力と貼り付け');
            await check('#context-checkbox');
            await page.locator('#context-input, #context-editable, #context-checkbox').evaluateAll(nodes => nodes.forEach(node => node.remove()));
            await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
            await page.waitForFunction(() => [...document.querySelectorAll('.PaletteFixedActions button')]
                .some(node => node.textContent === 'すべてリロール' && !node.disabled), null, { timeout: 90000 });
            for (const viewport of [{ width: 1200, height: 800 }, { width: 800, height: 1200 }]) {
                await page.setViewportSize(viewport);
                    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                    await check('.LayoutScreen, .LayoutArea, .PaletteViewport, .DiceViewport, .PaintingCard, .PaletteFixedActions');
                    await page.locator('.PaletteViewport').click({ button: 'right', position: { x: 5, y: 5 } });
                    assert.equal(await page.evaluate(() => contextEvents.at(-1)), true);
                    await page.locator('.DiceListOpen').tap();
                    await check('.DiceList, .DiceListFace');
                    await page.locator('.DiceListClose').tap();
                await page.screenshot({ path: `tmp_game_context_menu/${process.env.MYPALETTE_VERIFY_DIST === '1' ? 'dist' : 'dev'}-${viewport.width}-${reducedMotion}.png` });
            }
            await page.locator('[data-scene-area="hand"] [data-scene-card]').first().click();
            await check('.GameCardDetail, .GameCardDetail .PaintingCard');
            await page.locator('.GameCardDetail').getByRole('button', { name: '閉じる', exact: true }).click();
            // A dynamically created body sibling/top-layer dialog follows the same event path.
            await page.evaluate(() => {
                const dialog = document.createElement('dialog'); dialog.id = 'context-dialog';
                dialog.innerHTML = '<button>確認</button>'; document.body.append(dialog); dialog.showModal();
            });
            await check('#context-dialog, #context-dialog button');
            await page.locator('#context-dialog').evaluate(node => node.remove());
            if (process.env.MYPALETTE_VERIFY_DIST !== '1') {
                await page.evaluate(() => finishContextGame());
                await check('.ResultJournal, .JournalActions button');
                await page.locator('.JournalActions button').nth(1).click();
                await check('.TitleSign img');
                await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
                await page.locator('.DiceListOpen').waitFor();
                await check('.PaletteViewport');
            }
            assert.deepEqual(errors, []);
            console.log(`PASS context menu: ${reducedMotion}, ${process.env.MYPALETTE_VERIFY_DIST === '1' ? 'dist A/B' : 'dev A/B dimensions, end/restart'}`);
            await page.close();
        }
        console.log(`Browser: ${browser.version()}; Safari physical long press remains an owner check`);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
