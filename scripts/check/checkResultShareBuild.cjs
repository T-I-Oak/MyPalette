const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { installBuiltAssetRoutes } = require('../lib/builtAssetRoutes.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    const report = [];
    try {
        for (const viewport of [{ width: 1200, height: 800 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
            const page = await browser.newPage({ viewport, reducedMotion: 'reduce' }), errors = [], requests = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('request', request => requests.push(request.url()));
            page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
            await installBuiltAssetRoutes(page, base);
            await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
                write: async items => { window.copiedPNG = await items[0].getType('image/png'); },
            } }));
            await page.goto(base); await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
            for (let day = 1; day <= 4; day++) {
                await page.waitForSelector('[data-game-end-day]:enabled', { timeout: 90000 });
                await page.locator('[data-game-end-day]').click();
                const confirm = page.getByRole('button', { name: '仕事を終える', exact: true });
                if (await confirm.count()) await confirm.click();
                await page.waitForFunction(previousDay =>
                    document.querySelector('.ResultJournal')?.inert === false ||
                    (new RegExp(`Day ${previousDay + 1}(?![0-9])`).test(document.querySelector('.InfoDay')?.textContent ?? '') &&
                        document.querySelector('[data-game-end-day]')?.disabled === false),
                day, { timeout: 60000 });
                if (await page.locator('.ResultJournal').isVisible()) break;
            }
            const share = page.locator('.JournalActions button').first();
            await page.waitForFunction(() => !document.querySelector('.JournalActions button')?.disabled);
            const bounds = await page.locator('.ResultJournal').boundingBox();
            assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= viewport.height + 1);
            await share.click(); await page.waitForSelector('.ResultShareConfirm');
            assert.equal(await page.evaluate(() => window.copiedPNG.type), 'image/png');
            const size = await page.evaluate(async () => {
                const url = URL.createObjectURL(window.copiedPNG), image = new Image(); image.src = url; await image.decode();
                const result = [image.naturalWidth, image.naturalHeight]; URL.revokeObjectURL(url); return result;
            });
            assert.deepEqual(size, [1584, 1640]);
            assert.ok(requests.some(url => url === new URL('assets/my-palette-logo.png', base).href));
            await page.locator('.ResultShareConfirm button').last().click();
            await page.locator('.JournalActions button').last().click();
            assert.equal(await page.locator('.ResultShareStage, .ResultShareConfirm, .ResultJournal').count(), 0);
            assert.deepEqual(errors, []); report.push({ base, viewport, PNG: size, assets: 'resolved', exit: true });
            await page.close();
        }
        fs.writeFileSync('tmp_result_share/build-report.json', JSON.stringify(report, null, 2)); console.log(JSON.stringify(report));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
