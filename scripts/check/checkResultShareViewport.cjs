const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { journalViewports, browserUIAssumptions } = require('../lib/viewportCases.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_result_share_viewport'; fs.mkdirSync(output, { recursive: true });

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    const report = { browser: browser.version(), browserUIAssumptions, cases: [] };
    try {
        for (const language of ['ja', 'en']) for (const motion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ viewport: journalViewports[0], reducedMotion: motion, hasTouch: true });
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
                await page.waitForSelector('.ResultShareConfirm[open]');
                const focus = () => page.evaluate(() => {
                    const node = document.activeElement, style = getComputedStyle(node);
                    return { inside: !!node.closest('.ResultShareConfirm'), visible: node.matches(':focus-visible'), style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
                });
                for (const key of [null, 'Tab', 'Tab', 'Shift+Tab']) {
                    if (key) await page.keyboard.press(key);
                    const current = await focus(); assert.ok(current.inside);
                    if (current.visible) { assert.equal(current.style, 'solid'); assert.equal(current.width, '3px'); }
                    else assert.equal(current.style, 'none');
                }
                const content = await page.locator('.ResultShareConfirm').evaluate(dialog => {
                    const rect = node => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
                    return { dialog: rect(dialog), children: [...dialog.children].map(rect), scrollHeight: dialog.scrollHeight, height: dialog.clientHeight, pageScroll: document.scrollingElement.scrollTop };
                });
                assert.ok(content.dialog.left >= 0 && content.dialog.top >= 0 && content.dialog.right <= viewport.width && content.dialog.bottom <= viewport.height);
                assert.ok(content.children.every(r => r.top >= content.dialog.top && r.bottom <= content.dialog.bottom && r.left >= content.dialog.left && r.right <= content.dialog.right));
                assert.ok(content.scrollHeight <= content.height + 1); assert.equal(content.pageScroll, 0);
                if (motion === 'reduce') await page.screenshot({ path: `${output}/${language}-${viewport.width}x${viewport.height}.png` });
                await page.keyboard.press('Escape'); assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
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
            await page.setViewportSize(journalViewports[0]);
            await page.locator('.ResultJournal .JournalActions button').first().click();
            await page.locator('.ResultShareConfirm button').last().focus(); await page.keyboard.press('Enter');
            assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
            await page.locator('.ResultJournal .JournalActions button').first().click();
            await page.locator('.ResultShareConfirm button').first().focus(); await page.keyboard.press('Space');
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
