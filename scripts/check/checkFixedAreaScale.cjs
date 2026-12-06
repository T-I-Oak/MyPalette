const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { version } = require('../../package.json');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    fs.mkdirSync('tmp_fixed_area_scale', { recursive: true });
    try {
        for (const reducedMotion of ['reduce', 'no-preference']) {
            const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion });
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.route('**/src/main.js', async route => {
                const response = await route.fetch();
                await route.fulfill({ response, body: (await response.text()).replace('    mountGame(root, settings, presentation, () => {', '    window.scaleGame = mountGame(root, settings, presentation, () => {') + '\nwindow.scaleScreen = layoutScreen;' });
            });
            await page.goto(base);
            assert.match(await page.locator('.TitleMetadata').textContent(), new RegExp(`v${version.replaceAll('.', '\\.')}$`));
            await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
            await page.waitForFunction(() => document.querySelector('.HandFixedActions button:enabled') &&
                [...document.querySelectorAll('.PaletteFixedActions button')].some(node => !node.disabled), null, { timeout: 90000 });
            const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            const inspect = () => page.evaluate(() => {
                const frames = [...scaleScreen.areas].map(([id, area]) => {
                    const { rect, drawRect, fixedScale } = area.layoutFrame;
                    return { id, rect, drawRect, fixedScale, required: area.fixedSize };
                });
                const controls = document.querySelector('.PaletteFixedActions');
                const play = scaleScreen.areas.get('play');
                const playActions = document.querySelector('.PlayFixedActions');
                const playBounds = play.fixedLayer.getBoundingClientRect();
                const actionBounds = playActions.getBoundingClientRect();
                const parent = controls.parentElement.getBoundingClientRect();
                const buttons = [...controls.children].filter(node => !node.hidden).map(node => {
                    const bounds = node.getBoundingClientRect();
                    return { text: node.textContent, left: bounds.left, right: bounds.right,
                        overflow: node.scrollWidth - node.clientWidth };
                });
                return { frames, parent: { left: parent.left, right: parent.right }, buttons,
                    play: { rect: play.layoutFrame.rect, drawRect: play.layoutFrame.drawRect,
                        bottomInset: (playBounds.bottom - actionBounds.top) / play.layoutFrame.fixedScale,
                        actionHeight: actionBounds.height / play.layoutFrame.fixedScale } };
            });
            const results = [];
            for (const viewport of [{ width: 1200, height: 800 }, { width: 390, height: 844 },
                { width: 844, height: 390 }, { width: 320, height: 568 },
                { width: 600, height: 600 }, { width: 599, height: 600 }, { width: 1200, height: 180 }]) {
                await page.setViewportSize(viewport);
                await settle();
                const before = await inspect();
                assert.deepEqual(before.play.drawRect, before.play.rect, 'play drawing uses the full allocation');
                assert(Math.abs(before.play.bottomInset - 40) < 0.05, 'achievement controls retain their bottom position');
                assert(Math.abs(before.play.actionHeight - 36) < 0.05, 'achievement controls retain their height');
                const expected = Math.min(1, ...before.frames.flatMap(({ rect, required }) =>
                    [rect.width / required.width, rect.height / required.height]));
                for (const frame of before.frames) {
                    assert.equal(frame.fixedScale, expected);
                    assert(frame.drawRect.width > 0 && frame.drawRect.height > 0, frame.id);
                }
                for (const button of before.buttons) {
                    assert(button.left >= before.parent.left - 1 && button.right <= before.parent.right + 1, button.text);
                    assert(button.overflow <= 1, button.text);
                }
                await page.evaluate(() => scaleScreen.openPanel());
                await page.waitForTimeout(300);
                assert.deepEqual((await inspect()).frames.map(frame => frame.fixedScale), before.frames.map(frame => frame.fixedScale));
                await page.evaluate(() => scaleScreen.closePanel());
                await page.waitForTimeout(300);
                await page.screenshot({ path: `tmp_fixed_area_scale/${viewport.width}x${viewport.height}-${reducedMotion}.png` });
                results.push({ ...viewport, fixedScale: expected });
            }
            await page.setViewportSize({ width: 390, height: 844 });
            await settle();
            await page.locator('[data-scene-area="hand"] .PaintingCard').first().click();
            await page.locator('.GameCardDetail').waitFor();
            await page.locator('.GameCardDetail').getByRole('button', { name: '閉じる', exact: true }).click();
            const die = await page.locator('.PaletteViewport .DiceResult').first().boundingBox();
            await page.mouse.click(die.x + die.width / 2, die.y + die.height / 2);
            await page.locator('.DiceListOpen').click();
            assert(await page.locator('.DiceListRow.state-selected').count() > 0);
            await page.locator('.DiceListClose').click();
            const rights = await page.locator('.PaletteRerolls').textContent();
            await page.getByRole('button', { name: '1個リロール（リロール権1個消費）', exact: true }).click();
            if (await page.locator('.RerollConfirmation').count()) {
                await page.locator('.RerollConfirmation').getByRole('button', { name: 'リロールする', exact: true }).click();
            }
            await page.setViewportSize({ width: 844, height: 390 });
            await page.waitForFunction(() => !scaleGame.session.game.state.rollRequest && !scaleGame.session.game.task, null, { timeout: 90000 });
            assert.notEqual(await page.locator('.PaletteRerolls').textContent(), rights);
            assert.deepEqual(errors, []);
            console.log(JSON.stringify({ reducedMotion, results, cardDetail: 'passed', selection: 'passed', rerollResize: 'passed' }));
            await page.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
