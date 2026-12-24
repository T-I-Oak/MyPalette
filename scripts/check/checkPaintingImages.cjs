const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3001/MyPalette/';
const directory = 'tmp_painting_images';
fs.mkdirSync(directory, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const report = [];
    try {
        for (const [mode, width, height, reducedMotion] of [
            ['normal', 1200, 800, 'no-preference'], ['partial', 1200, 800, 'no-preference'],
            ['all', 390, 844, 'reduce'], ['all', 844, 390, 'no-preference'],
            ['timeout', 1200, 800, 'no-preference'], ['decode', 390, 844, 'reduce'],
        ].filter(item => !process.env.MYPALETTE_IMAGE_MODES || process.env.MYPALETTE_IMAGE_MODES.split(',').includes(item[0]))) {
            const page = await browser.newPage({ viewport: { width, height }, reducedMotion });
            const errors = []; page.on('pageerror', error => errors.push(error.message));
            if (mode === 'timeout') await page.route(/\/assets\/paintings\/.*\.png/, async route => {
                await new Promise(resolve => setTimeout(resolve, 5500));
                if (!page.isClosed()) await route.continue().catch(error => { if (!page.isClosed()) throw error; });
            });
            if (mode === 'decode') await page.addInitScript(() => {
                const decode = HTMLImageElement.prototype.decode;
                HTMLImageElement.prototype.decode = function () {
                    return this.src.includes('/assets/paintings/') ? Promise.reject(new DOMException('Test decode', 'EncodingError')) : decode.call(this);
                };
            });
            await page.goto(new URL(`tmp_painting_images_review.html?images=${mode}`, base).href);
            const idle = () => page.waitForFunction(() => window.review?.session.game.state.phase === 'play' &&
                !review.session.game.state.rollRequest && !reviewPresentation.cards.busy &&
                !document.querySelector('[data-card-scene-motion]'), null, { timeout: 90000 });
            await idle(); await page.locator('#painting-prepare').click();
            await page.waitForFunction(() => [...document.querySelectorAll('[data-scene-id="A01"] img')].every(image => image.complete));
            const key = `${mode}-${width}`;
            if (mode !== 'normal') await page.waitForSelector('[data-scene-id="A01"] img.state-unavailable', { state: 'attached' });
            await page.screenshot({ path: `${directory}/${key}-cards.png` });
            // The inspector uses the same Card class and has a separate request lifetime.
            await page.locator('[data-scene-id="A01"] .PaintingName').click({ force: true });
            await page.waitForSelector('.GameCardDetail');
            await page.evaluate(async () => {
                const { paintingReady } = await import('./src/game/paintingImages.js');
                await Promise.all([...document.querySelectorAll('.GameCardDetail img')].map(image => paintingReady(image)));
            });
            await page.screenshot({ path: `${directory}/${key}-detail.png` });
            await page.getByRole('button', { name: '閉じる', exact: true }).click({ force: true });
            await page.locator('.HandFixedActions [data-card-id="A01"] button:enabled').click({ force: true });
            await idle();
            const id = await page.evaluate(() => review.session.game.state.dice[0].id);
            await page.locator(`.PaletteViewport .DiceResult[data-die-id="${id}"]`).click({ force: true });
            await page.getByRole('button', { name: '選択ダイスで達成', exact: true }).first().click({ force: true });
            await idle();
            assert.equal(await page.evaluate(() => review.session.game.state.shipped.filter(card => card.id === 'A01' && card.step === 3).length), 1);
            await page.screenshot({ path: `${directory}/${key}-shipped.png` });
            await page.locator('#painting-journal').click();
            await page.waitForFunction(() => document.querySelector('.ResultJournal')?.inert === false);
            if (mode === 'timeout') await page.waitForTimeout(2000);
            await page.screenshot({ path: `${directory}/${key}-journal.png` });
            assert.equal(await page.locator('.JournalPainting').count(), 3);
            if (mode === 'partial') assert.equal(await page.locator('.JournalPainting.state-unavailable').count(), 1);
            if (['all', 'timeout', 'decode'].includes(mode)) assert.equal(await page.locator('.JournalPainting.state-unavailable').count(), 3);
            await page.locator('.JournalActions button:last-child').click({ force: true });
            await idle();
            assert.equal(await page.locator('.ResultScreen').count(), 0);
            assert.deepEqual(errors, []);
            report.push({ mode, width, height, reducedMotion, shippedOnce: true, restarted: true });
            fs.writeFileSync(`${directory}/report.json`, JSON.stringify(report, null, 2));
            console.log(`PASS ${key}: detail, achievement, shipment, journal, restart`);
            await page.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
