const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_records_safe_area';
const version = require('../../package.json').version;
const sharedModule = new URL(`@fs/${path.resolve(__dirname, '../../../GameWorksOAK/src/lib/core/i18n.js').replaceAll('\\', '/')}`, base).href;
const sizes = [[375, 667], [667, 375], [375, 553], [667, 285], [390, 844], [844, 390], [1200, 800], [768, 1024], [1024, 768]];
const insetCases = [
    { top: 0, right: 0, bottom: 0, left: 0 },
    { top: 24, right: 44, bottom: 34, left: 44 },
];
fs.mkdirSync(output, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const report = { browser: browser.version(), simulated: true, cases: [] };
    try {
        for (const reducedMotion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ reducedMotion, hasTouch: true });
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.addInitScript(() => {
                const cards = ['A01', 'B02', 'C03'];
                const results = Array.from({ length: 10 }, (_, index) => ({ order: index + 1, endedAt: index,
                    maxCredit: index + 3, fame: index, day: index + 1, shipped: 0, paintings: cards.map(id => ({ id, step: 0 })) }));
                localStorage.setItem('MyPalette', JSON.stringify({ creditRecords: { v: 0, d: {
                    unlocked: true, totalGames: 10, cards: Object.fromEntries(cards.map(id => [id, 0])),
                    counts: Object.fromEntries(cards.map(id => [id, [10, 0, 0, 0]])), results,
                } } }));
            });
            let insets;
            await page.route(/recordsScreen\.css(?:\?.*)?$/, async route => {
                const response = await route.fetch();
                let body = await response.text();
                for (const [side, value] of Object.entries(insets)) body = body.replaceAll(`env(safe-area-inset-${side})`, `${value}px`);
                await route.fulfill({ response, body });
            });
            for (insets of insetCases) {
                await page.goto(base);
                await page.getByRole('button', { name: /^(記録|Records)$/ }).click();
                await page.waitForSelector('.RecordsScreen');
                assert.ok(await page.locator('.TitleMetadata').textContent().then(text => text.includes(`v${version}`)));
                for (const language of ['ja', 'en']) {
                    await page.evaluate(async ({ module, language }) => (await import(module)).setLanguage(language), { module: sharedModule, language });
                    for (const [width, height] of sizes) {
                        await page.setViewportSize({ width, height });
                        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                        const layout = await page.evaluate(() => {
                            const screen = document.querySelector('.RecordsScreen'), style = getComputedStyle(screen);
                            const rect = node => { const r = node.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
                            return { padding: Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].map(side => [side.toLowerCase(), parseFloat(style[`padding${side}`])])),
                                footer: rect(document.querySelector('.RecordsFooter .Button')),
                                list: rect(document.querySelector('.RecordsList')),
                                controls: [...document.querySelectorAll('.RecordsKinds .Button, .RecordsMetrics .Button')].map(rect),
                                viewportHeight: document.querySelector('.RecordsViewport').clientHeight };
                        });
                        const detail = JSON.stringify({ width, height, language, reducedMotion, insets, layout });
                        for (const side of Object.keys(insets)) assert.ok(layout.padding[side] >= insets[side], detail);
                        for (const box of [layout.footer, layout.list, ...layout.controls]) {
                            assert.ok(box.left >= insets.left - 1 && box.right <= width - insets.right + 1 &&
                                box.top >= insets.top - 1 && box.bottom <= height - insets.bottom + 1, detail);
                        }
                        assert.ok(layout.viewportHeight >= 28, detail);
                        await page.locator('.RecordsViewport').evaluate(node => { node.scrollTop = 0; });
                        const track = await page.locator('.RecordsList > .ScrollBar').boundingBox();
                        await page.mouse.click(track.x + track.width / 2, track.y + track.height - 2);
                        assert.ok(await page.locator('.RecordsViewport').evaluate(node =>
                            Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop) < 2), detail);
                        report.cases.push({ width, height, language, reducedMotion, insets: { ...insets }, layout });
                        if (language === 'ja' && reducedMotion === 'reduce' && insets.bottom && [375, 667, 844].includes(width)) {
                            await page.screenshot({ path: `${output}/insets-${width}-${height}.png` });
                        }
                        await page.locator('.RecordsFooter .Button').click();
                        await page.getByRole('button', { name: language === 'ja' ? '記録' : 'Records', exact: true }).click();
                        await page.waitForSelector('.RecordsScreen');
                    }
                }
            }
            assert.deepEqual(errors, []); await context.close();
        }
        fs.writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2));
        console.log(`PASS: ${report.cases.length} simulated safe-area layouts; controls and footer stay inside; scroll and return work`);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
