const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, reducedMotion: 'reduce' });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(new URL('tmp_special_notices_review.html', base).href);
        await page.waitForFunction(() => window.specialNoticeReview?.current);
        const layout = await page.locator('#preview .EffectNotice').first().evaluate(node => ({ display: getComputedStyle(node).display, column: getComputedStyle(node).gridTemplateColumns.split(' ')[0] }));
        assert.deepEqual(layout, { display: 'grid', column: '52px' });
        const ids = await page.locator('#case option').evaluateAll(nodes => nodes.map(node => node.value));
        assert.equal(ids.length, 90);
        for (const timing of ['immediate', 'dayEnd']) {
            await page.selectOption('#timing', timing);
            for (const id of ids) {
                await page.selectOption('#case', id);
                assert.equal(await page.locator('#result').innerText(), '期待結果と一致', `${timing}/${id}`);
                await page.waitForFunction(() => document.querySelectorAll('#preview .EffectNotice.special .EffectBodyRow > .CardIcon canvas').length === window.specialNoticeReview.expected.flat().length);
                const pixelsMatch = await page.evaluate(async () => {
                    const { effectIconCanvas } = await import('./src/icons/render.js');
                    const expected = window.specialNoticeReview.expected.flat();
                    const actual = [...document.querySelectorAll('#preview .EffectNotice.special .EffectBodyRow > .CardIcon canvas')];
                    return actual.every((canvas, i) => {
                        const reference = effectIconCanvas(expected[i], canvas.height);
                        if (reference.width !== canvas.width || reference.height !== canvas.height) return false;
                        const a = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
                        const b = reference.getContext('2d').getImageData(0, 0, reference.width, reference.height).data;
                        return a.every((value, index) => value === b[index]);
                    });
                });
                assert.ok(pixelsMatch, `icon pixels differ: ${timing}/${id}`);
            }
        }
        for (const [width, height] of [[390, 844], [844, 390], [375, 553]]) {
            await page.setViewportSize({ width, height });
            await page.selectOption('#case', 'all-three');
            const overflow = await page.locator('#preview .EffectNotice').evaluateAll(nodes => nodes.some(n => n.scrollWidth > n.clientWidth));
            assert.equal(overflow, false, `overflow at ${width}`);
        }
        await page.selectOption('#timing', 'immediate');
        await page.selectOption('#case', 'pair-fame1-draw1');
        await page.locator('#replay').click();
        assert.equal(await page.locator('.EffectNoticeLayer .EffectNoticeGroup').count(), 1);
        assert.equal(await page.locator('.EffectNoticeLayer .EffectNotice').count(), 2);
        await page.waitForFunction(() => !document.querySelector('.EffectNoticeLayer .EffectNotice'));
        await page.selectOption('#timing', 'dayEnd');
        await page.locator('#replay').click();
        assert.equal(await page.locator('.EffectNoticeLayer .EffectNotice').count(), 1);
        await page.waitForFunction(() => document.querySelector('.EffectNoticeLayer .EffectNotice')?.dataset.noticeId === window.specialNoticeReview.events.at(-1).id.toString());
        await page.waitForFunction(() => !document.querySelector('.EffectNoticeLayer .EffectNotice'));
        assert.deepEqual(errors, []);
        console.log('PASS: 90 cases x immediate/day-end = 180 paths, exact aggregate icon pixels, narrow screens and real toast replay');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
