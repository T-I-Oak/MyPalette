const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1200, height: 900 } });
        const errors = [];
        page.on('pageerror', error => { errors.push(error.message); console.error('pageerror:', error.message); });
        async function start(mode) {
            await page.goto(new URL('tmp_effect_toasts_review.html', base).href);
            await page.locator('#prepare:enabled').waitFor({ timeout: 60000 });
            await page.selectOption('#mode', mode);
            await page.locator('#prepare').click();
            if (mode !== 'burst') await page.locator('.HandFixedActions button:enabled').first().click();
            await page.locator('.EffectNotice').first().waitFor();
        }
        for (const [width, height] of [[1200, 900], [390, 844], [844, 390], [375, 553]]) {
            await page.setViewportSize({ width, height });
            await start('simple');
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
            const bounds = await page.locator('.EffectNoticeGroup').evaluate(node => {
                const r = node.getBoundingClientRect();
                return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
            });
            assert.ok(bounds.left >= 0 && bounds.right <= width && bounds.top <= 24 && bounds.bottom <= height);
            await page.locator('#prepare').focus();
            await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
            assert.equal(await page.evaluate(() => document.activeElement.id), 'prepare', 'toast expiry preserves focus');
        }
        await page.setViewportSize({ width: 1200, height: 900 });
        await start('burst');
        assert.equal(await page.locator('.EffectNotice').count(), 1);
        await page.waitForFunction(() => document.querySelector('.EffectNotice')?.dataset.noticeId === '2');
        assert.equal(await page.locator('.EffectNotice').count(), 1);
        await page.waitForFunction(() => document.querySelector('.EffectNotice')?.dataset.noticeId === '6');
        await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
        for (const mode of ['reroll', 'stock', 'exchange', 'special']) {
            await start(mode);
            if (mode === 'special') {
                assert.equal(await page.locator('.EffectNotice.special .EffectBodyRow').count(), 1);
                assert.equal(await page.locator('.EffectNoticeGroup > .EffectNotice').count(), 2);
                if (process.env.MYPALETTE_UI_SCREENSHOT) await page.screenshot({ path: process.env.MYPALETTE_UI_SCREENSHOT });
            } else {
                const expected = { reroll: 'dice', stock: 'stock', exchange: 'handReturn' }[mode];
                assert.equal(await page.evaluate(() => window.toastReview.mounted.session.game.state.pending.kind), expected);
                if (mode === 'reroll') {
                    const confirm = page.getByRole('button', { name: '1個以上選択してリロールする', exact: true });
                    assert.equal(await confirm.isDisabled(), true);
                    const die = await page.locator('.PaletteViewport .DiceResult:not([hidden])').first().boundingBox();
                    await page.mouse.click(die.x + die.width / 2, die.y + die.height / 2);
                    assert.equal(await confirm.isEnabled(), true);
                    assert.ok(await page.locator('.EffectNotice').count() > 0);
                    await confirm.click();
                } else {
                    const action = page.locator(mode === 'stock' ? '.StockFixedActions button:enabled' : '.HandFixedActions button:enabled').first();
                    await action.waitFor();
                    assert.ok(await page.locator('.EffectNotice').count() > 0);
                    await action.click();
                    if (mode === 'exchange') {
                        assert.equal(await page.evaluate(() => window.toastReview.mounted.session.game.state.pending.kind), 'stock');
                        await page.locator('.StockFixedActions button:enabled').first().click();
                    }
                    await page.waitForFunction(() => !window.toastReview.mounted.session.game.state.pending);
                }
            }
            await page.evaluate(() => window.toastReview.mounted.dispose());
            assert.equal(await page.locator('.EffectNoticeLayer').count(), 0);
        }
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await start('burst');
        await page.waitForFunction(() => document.querySelector('.EffectNoticeGroup.state-leaving'));
        const motion = await page.evaluate(() => {
            const entering = document.querySelector('.EffectNoticeGroup:not(.state-leaving)');
            const leaving = document.querySelector('.EffectNoticeGroup.state-leaving');
            return [entering, leaving].map(node => {
                const animation = node.getAnimations()[0]; animation.pause();
                animation.currentTime = 0; const from = new DOMMatrix(getComputedStyle(node).transform).m42;
                animation.currentTime = 220; const to = new DOMMatrix(getComputedStyle(node).transform).m42;
                animation.play(); return { from, to };
            });
        });
        assert.ok(motion[0].from < motion[0].to, 'new toast descends');
        assert.ok(motion[1].to < motion[1].from, 'previous toast immediately ascends');
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator('#width').click();
        await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
        assert.deepEqual(errors, []);
        console.log('PASS: review controls, A/B, short/narrow viewports, fixed scale, focus, six-event burst order, selection scenes, specials, disposal and normal motion');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
