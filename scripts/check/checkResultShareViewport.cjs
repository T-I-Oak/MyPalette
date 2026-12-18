const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { journalViewports, browserUIAssumptions } = require('../lib/viewportCases.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_result_share_viewport'; fs.mkdirSync(output, { recursive: true });

async function checkModalRecovery(page, { touch }) {
    const activate = locator => touch ? locator.tap() : locator.click();
    const share = page.locator('.ResultJournal .JournalActions button').first();
    const gear = page.locator('.SettingsButton');
    const background = page.locator('#layout-screen');
    const retry = page.locator('gameworks-save-recovery button');
    await page.evaluate(async () => {
        const { gameData } = await import('./src/game/gameData.js');
        const original = Storage.prototype.setItem;
        window.saveTest = { writes: 0, blocked: true, clicks: 0 };
        Storage.prototype.setItem = function (key, value) {
            if (this === localStorage && key === 'MyPalette') {
                saveTest.writes++;
                if (saveTest.blocked) throw new DOMException('Simulated quota', 'QuotaExceededError');
            }
            return original.call(this, key, value);
        };
        window.failSave = value => {
            saveTest.blocked = true;
            gameData().setSavedData('modalRecoveryCheck', value);
        };
        const probe = document.createElement('button');
        probe.id = 'modal-input-probe';
        probe.style.cssText = 'position:fixed;left:10px;top:10px;padding:6px;z-index:var(--oak-layer-game)';
        probe.textContent = 'Background input';
        probe.addEventListener('click', () => saveTest.clicks++);
        document.body.append(probe);
    });
    const probe = page.locator('#modal-input-probe');
    const point = await probe.boundingBox();
    const hit = () => (touch ? page.touchscreen.tap(point.x + 5, point.y + 5) : page.mouse.click(point.x + 5, point.y + 5));
    for (const [trigger, selector, value] of [[gear, '.SettingsDialog', 'settings'], [share, '.ResultShareConfirm', 'share']]) {
        // Test a pre-existing warning for settings and a warning inserted during result sharing.
        if (value === 'settings') await page.evaluate(value => failSave(value), value);
        await activate(trigger);
        const panel = page.locator(selector);
        await panel.waitFor();
        assert.equal(await panel.evaluate(node => node.tagName), 'SECTION');
        assert.equal(await background.evaluate(node => node.inert), true);
        await hit();
        await probe.evaluate(node => node.focus());
        assert.equal(await probe.evaluate(node => document.activeElement === node), false);
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => saveTest.clicks), 0);
        if (value === 'share') await page.evaluate(value => failSave(value), value);
        await retry.waitFor();
        const before = await page.evaluate(() => { saveTest.blocked = false; return saveTest.writes; });
        await activate(retry);
        await retry.waitFor({ state: 'detached' });
        assert.deepEqual(await page.evaluate(() => [saveTest.writes, JSON.parse(localStorage.getItem('MyPalette')).modalRecoveryCheck.d]), [before + 1, value]);
        await page.keyboard.press('Escape');
        if (value === 'share') {
            assert.equal(await panel.isVisible(), true);
            await activate(panel.locator('button').last());
        }
        assert.equal(await panel.isVisible(), false);
        assert.equal(await trigger.evaluate(node => node === document.activeElement), value === 'settings');
        assert.equal(await background.evaluate(node => node.inert), false);
    }
    await hit();
    assert.equal(await page.evaluate(() => saveTest.clicks), 1);
    await probe.evaluate(node => node.remove());
}

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    const report = { browser: browser.version(), browserUIAssumptions, cases: [] };
    try {
        for (const language of ['ja', 'en']) for (const motion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ viewport: journalViewports[0], reducedMotion: motion, hasTouch: motion === 'reduce' });
            await context.addInitScript(language => {
                localStorage.setItem('gameworks_portal_lang', language);
                Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async () => {} } });
                window.openedPosts = []; window.open = url => { window.openedPosts.push(url); };
            }, language);
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.goto(new URL('tmp_result_share_review.html', base).href);
            await page.locator('.TitleMenu button').first().click();
            await page.waitForSelector('[data-game-end-day]:enabled', { timeout: 90000 });
            await page.locator('#result-review summary').click(); await page.locator('#result-count').selectOption('3');
            await page.locator('#result-prepare').click();
            await page.waitForFunction(() => document.querySelector('.ResultJournal')?.inert === false);
            await page.waitForFunction(() => !document.querySelector('.JournalActions button').disabled);
            for (const viewport of journalViewports) {
                await page.setViewportSize(viewport);
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                const actualViewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
                assert.deepEqual(actualViewport, viewport);
                const journal = await page.locator('.ResultJournal').boundingBox();
                assert.ok(journal.x >= 0 && journal.y >= 0 && journal.x + journal.width <= viewport.width + 1 && journal.y + journal.height <= viewport.height + 1);
                await page.locator('.ResultJournal .JournalViewport').evaluate(node => node.scrollTop = 0);
                await page.locator('.ResultJournal .JournalViewport').hover(); await page.mouse.wheel(0, 10000);
                await page.waitForFunction(() => document.querySelector('.ResultJournal .JournalViewport').scrollTop > 0);
                await page.locator('.ResultJournal .JournalThumbnail').last().scrollIntoViewIfNeeded();
                const scroll = await page.locator('.ResultJournal .JournalViewport').evaluate(node => node.scrollTop);
                await page.locator('.ResultJournal .JournalActions button').first().click();
                await page.waitForSelector('.ResultShareConfirm');
                for (const key of [null, 'Tab', 'Shift+Tab', 'Enter', 'Space']) {
                    if (key) await page.keyboard.press(key);
                    assert.equal(await page.locator('.ResultShareConfirm').isVisible(), true);
                    assert.equal(await page.locator('.ResultShareConfirm :focus').count(), 0);
                }
                const content = await page.locator('.ResultShareConfirm').evaluate(dialog => {
                    const rect = node => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
                    return { dialog: rect(dialog), children: [...dialog.children].map(rect), scrollHeight: dialog.scrollHeight, height: dialog.clientHeight, pageScroll: document.scrollingElement.scrollTop };
                });
                assert.ok(content.dialog.left >= 0 && content.dialog.top >= 0 && content.dialog.right <= viewport.width && content.dialog.bottom <= viewport.height);
                assert.ok(content.children.every(r => r.top >= content.dialog.top && r.bottom <= content.dialog.bottom && r.left >= content.dialog.left && r.right <= content.dialog.right));
                assert.ok(content.scrollHeight <= content.height + 1); assert.equal(content.pageScroll, 0);
                if (motion === 'reduce') await page.screenshot({ path: `${output}/${language}-${viewport.width}x${viewport.height}.png` });
                await page.keyboard.press('Escape');
                assert.equal(await page.locator('.ResultShareConfirm').isVisible(), true);
                await page.locator('.ResultShareConfirm button').last().click();
                assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
                assert.equal(await page.locator('.ResultJournal .JournalViewport').evaluate(node => node.scrollTop), scroll);
                await page.locator('.ResultJournal .JournalActions button').first().click();
                if (viewport.height === 285) {
                    await page.setViewportSize({ width: 375, height: 553 });
                    assert.ok((await page.locator('.ResultShareConfirm').boundingBox()).y >= 0);
                }
                await page.locator('.ResultShareConfirm button').last().click();
                assert.deepEqual(await page.evaluate(() => window.openedPosts), []);
                report.cases.push({ language, motion, viewport: actualViewport, focus: true, allContentVisible: true, scrollPreserved: true });
            }
            await page.setViewportSize(motion === 'reduce' ? { width: 390, height: 844 } : { width: 1200, height: 800 });
            await checkModalRecovery(page, { touch: motion === 'reduce' });
            report.cases.push({ language, input: motion === 'reduce' ? 'emulated touch' : 'mouse', modalRecovery: true });
            await page.setViewportSize(journalViewports[0]);
            await page.locator('.ResultJournal .JournalActions button').first().click();
            const open = page.locator('.ResultShareConfirm button').first();
            await open.focus();
            await page.keyboard.press('Space');
            await page.keyboard.press('Enter');
            assert.equal(await page.locator('.ResultShareConfirm').isVisible(), true);
            assert.deepEqual(await page.evaluate(() => window.openedPosts), []);
            await open.click();
            assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
            assert.equal(await page.evaluate(() => window.openedPosts.length), 1);
            await page.locator('.ResultJournal .JournalActions button').last().click();
            await page.locator('.TitleMenu button').first().click();
            await page.waitForSelector('[data-game-end-day]:enabled', { timeout: 90000 });
            assert.equal(await page.locator('.ResultJournal, .ResultShareConfirm, .ResultShareStage').count(), 0);
            assert.deepEqual(errors, []); await context.close(); console.log(`PASS ${language}/${motion}: viewports, focus, content, resize, scroll, exit/restart`);
        }
        fs.writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
