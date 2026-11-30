const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.goto(new URL('tmp_painting_size_review.html', base).href);
        await page.waitForFunction(() => window.paintingReview);
        assert.equal(await page.locator('#version').textContent(), 'v' + require('../../package.json').version);
        assert.equal(await page.locator('#artwork option').count(), 45);
        for (const [id, step] of [['A01', '0'], ['B08', '1'], ['C15', '2']]) {
            await page.selectOption('#artwork', id); await page.selectOption('#step', step);
            await page.locator('#paint').click();
            await page.waitForFunction(() => document.querySelector('#status').textContent.includes('描き換え完了'));
            const referenceSteps = await page.locator('#source img').evaluateAll(nodes => nodes.map(node => Number(node.src.match(/-(\d)\.png$/)[1])));
            assert.deepEqual(referenceSteps, Number(step) < 2 ? [Number(step) + 1, Number(step) + 2] : [3]);
            assert.equal(await page.locator('.PaintingCard').evaluate(n => n.style.opacity), '0');
            fs.mkdirSync('tmp_painting_sizes', { recursive: true });
            await page.screenshot({ path: `tmp_painting_sizes/review-${id}-${step}-desktop.png` });
            await page.setViewportSize({ width: 390, height: 844 }); await page.selectOption('#scale', '1.3');
            await page.screenshot({ path: `tmp_painting_sizes/review-${id}-${step}.png` });
            await page.locator('#restore').click();
            await page.waitForFunction(() => !document.querySelector('#restore').disabled);
            assert.equal(await page.locator('.PaintingCard').evaluate(n => n.style.opacity), '1');
            await page.setViewportSize({ width: 1200, height: 800 });
        }
        assert.deepEqual(errors, []);
        console.log('PASS: review v' + require('../../package.json').version + ', 45 choices, A01/B08/C15, all 3 transitions, A/B resize, scale1.3, restoration');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
