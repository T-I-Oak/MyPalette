const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_gallery_zoom_safe_area';
const version = require('../../package.json').version;
const sharedModule = new URL(`@fs/${path.resolve(__dirname, '../../../GameWorksOAK/src/lib/core/i18n.js').replaceAll('\\', '/')}`, base).href;
const sizes = [[375, 667], [667, 375], [375, 553], [667, 285], [390, 844], [844, 390], [1200, 800], [768, 1024], [1024, 768]];
const none = { top: 0, right: 0, bottom: 0, left: 0 };
const safe = { top: 24, right: 44, bottom: 34, left: 44 };
const cards = ['A01', 'A02', 'B01', 'B02', 'C01', 'C02'];
fs.mkdirSync(output, { recursive: true });
const settle = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const ready = page => page.waitForSelector('.GalleryZoom:not([data-motion])');
const exhibitLayout = ({ activeTargets, settingsHitBox, ...layout }) => layout;
async function setInsets(page, insets) {
    await page.evaluate(values => {
        for (const [side, value] of Object.entries(values)) document.documentElement.style.setProperty(`--test-safe-${side}`, `${value}px`);
    }, insets);
    await settle(page);
}
async function measure(page) {
    return page.locator('.GalleryZoom').evaluate(zoom => {
        const rect = node => {
            const box = node.getBoundingClientRect();
            return Object.fromEntries(['left', 'top', 'right', 'bottom', 'width', 'height'].map(key => [key, box[key]]));
        };
        const frame = zoom.querySelector('.GalleryZoomFrame'), style = getComputedStyle(zoom);
        const art = zoom.querySelector('.GalleryZoomArtwork'), certificate = zoom.querySelector('.PaintingCertificate');
        return {
            padding: Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].map(side => [side.toLowerCase(), parseFloat(style[`padding${side}`])])),
            viewport: rect(zoom.querySelector('.GalleryZoomViewport')), frame: rect(frame), art: rect(art),
            controls: [...zoom.querySelectorAll('button')].map(rect),
            activeTargets: [...document.querySelectorAll('button, [role="button"], a[href], input, select')]
                .filter(node => !node.closest('[inert]') && !node.disabled && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden')
                .map(node => ({ selector: node.className, ...rect(node) })),
            settingsHitBox: (() => {
                const button = document.querySelector('.SettingsButton'), box = rect(button), after = getComputedStyle(button, '::after');
                return { left: box.left + parseFloat(after.left), right: box.right - parseFloat(after.right),
                    top: box.top + parseFloat(after.top), bottom: box.bottom - parseFloat(after.bottom) };
            })(),
            children: [...zoom.querySelectorAll('.GalleryFrame, .GalleryZoomArtwork, .PaintingCertificate, .GalleryStatistics')].map(rect),
            ribbonBounds: [...zoom.querySelectorAll('.GalleryCompletionRibbon')].map(rect),
            ratios: [art.clientWidth / art.clientHeight, certificate.getBoundingClientRect().width / frame.getBoundingClientRect().width,
                parseFloat(getComputedStyle(certificate.querySelector('.PaintingCertificateTitle')).fontSize) / frame.getBoundingClientRect().width],
            colors: ['--frame-outer', '--frame-inner'].map(key => getComputedStyle(frame).getPropertyValue(key).trim()),
            overflow: zoom.scrollWidth > zoom.clientWidth + 1 || zoom.scrollHeight > zoom.clientHeight + 1,
            textOverflow: [...zoom.querySelectorAll('.GalleryStatistic')].some(node => node.scrollWidth > node.clientWidth + 1),
            ribbon: zoom.querySelectorAll('.GalleryCompletionRibbon').length,
        };
    });
}
function check(layout, width, height, insets, detail) {
    const message = JSON.stringify({ ...detail, width, height, insets, layout });
    const padding = height <= 420 ? 12 : 24;
    for (const side of Object.keys(insets)) assert.equal(layout.padding[side], Math.max(padding, insets[side]), message);
    for (const box of [...layout.controls, ...layout.activeTargets, layout.settingsHitBox]) {
        assert.ok(box.left >= insets.left - 1 && box.right <= width - insets.right + 1 &&
            box.top >= insets.top - 1 && box.bottom <= height - insets.bottom + 1, message);
    }
    assert.ok(layout.frame.width <= layout.viewport.width * .9 + 1 && layout.frame.height <= layout.viewport.height * .9 + 1, message);
    for (const box of [layout.frame, ...layout.children]) {
        assert.ok(box.left >= layout.viewport.left - 1 && box.right <= layout.viewport.right + 1 &&
            box.top >= layout.viewport.top - 1 && box.bottom <= layout.viewport.bottom + 1, message);
        assert.ok(box.bottom <= Math.min(...layout.controls.map(control => control.top)), message);
    }
    // The owner's accepted decoration may overlap the safe area, provided it remains visible on screen.
    for (const box of layout.ribbonBounds) assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, message);
    assert.ok(Math.abs(layout.art.width / layout.art.height - 1.5) < .01, message);
    assert.equal(layout.overflow, false, message);
    assert.equal(layout.textOverflow, false, message);
}
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const report = { version, browser: browser.version(), base, simulated: true, cases: [], comparisons: [], representatives: [], interactions: [] };
    try {
        for (const reducedMotion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ reducedMotion, hasTouch: true });
            try {
                const page = await context.newPage(), errors = [];
                page.on('pageerror', error => errors.push(error.message));
                await page.addInitScript(() => {
                    const ids = ['A', 'B', 'C'].flatMap(grade => Array.from({ length: 15 }, (_, index) => `${grade}${String(index + 1).padStart(2, '0')}`));
                    const paintings = ['A01', 'A02', 'B01', 'B02', 'C01', 'C02'].map((id, index) => ({ id, step: index % 2 ? 3 : 0 }));
                    localStorage.setItem('MyPalette', JSON.stringify({ 'ui.gallerySize': { v: 0, d: 'medium' }, creditRecords: { v: 0, d: {
                        unlocked: true, totalGames: 10, cards: Object.fromEntries(ids.map(id => [id, Number(id.slice(1)) % 2 ? 0 : 3])),
                        counts: Object.fromEntries(ids.map(id => [id, Array.from({ length: 4 }, (_, i) => i === (Number(id.slice(1)) % 2 ? 0 : 3) ? 10 : 0)])),
                        results: Array.from({ length: 10 }, (_, index) => ({ order: index + 1, endedAt: index, maxCredit: 3 + index,
                            fame: index, day: index + 1, shipped: 0, paintings: index % 2 ? paintings.slice(0, 3) : paintings.slice(3) })),
                    } } }));
                });
                // Apply one simulated device condition to every stylesheet, including global settings controls.
                await page.route(/\.css(?:\?.*)?$/, async route => {
                    const response = await route.fetch();
                    let body = await response.text();
                    for (const side of Object.keys(none)) body = body.replaceAll(`env(safe-area-inset-${side})`, `var(--test-safe-${side}, 0px)`);
                    await route.fulfill({ response, body });
                });
                await page.goto(base);
                await page.getByText(`v${version}`, { exact: true }).waitFor();
                const storage = await page.evaluate(() => localStorage.getItem('MyPalette'));
                for (const entry of ['gallery', 'ranking']) {
                    await page.getByRole('button', { name: entry === 'gallery' ? 'ギャラリー' : '記録', exact: true }).click();
                    const source = entry === 'gallery' ? '.GalleryViewport .GalleryCard' : '.RecordsContent .RecordPainting';
                    for (const selected of [0, 1]) {
                    await setInsets(page, none);
                    await page.locator(source).nth(selected).click(); await ready(page);
                    for (const language of ['ja', 'en']) {
                        await page.evaluate(async ({ module, language }) => (await import(module)).setLanguage(language), { module: sharedModule, language });
                        for (const insets of [none, safe]) {
                            await setInsets(page, insets);
                            for (const [width, height] of sizes) {
                                await page.setViewportSize({ width, height }); await settle(page);
                                const layout = await measure(page), detail = { entry, language, reducedMotion, step: selected ? 3 : 0 };
                                check(layout, width, height, insets, detail);
                                report.cases.push({ ...detail, width, height, insets, layout });
                                if (insets === none) {
                                    // Restore the previous fixed-padding rule to compare unchanged geometry.
                                    const old = await page.addStyleTag({ content: '.GalleryZoom { padding: 24px !important } @media(max-height:420px) { .GalleryZoom { padding: 12px !important } }' });
                                    await settle(page); const baseline = await measure(page); await old.evaluate(node => node.remove());
                                    await settle(page); assert.deepEqual(exhibitLayout(await measure(page)), exhibitLayout(baseline));
                                    const minimum = height <= 420 ? 12 : 24;
                                    const small = Object.fromEntries(Object.keys(none).map(side => [side, minimum / 2]));
                                    await setInsets(page, small);
                                    check(await measure(page), width, height, small, detail);
                                    assert.deepEqual(exhibitLayout(await measure(page)), exhibitLayout(baseline));
                                    await setInsets(page, Object.fromEntries(Object.keys(none).map(side => [side, minimum])));
                                    assert.deepEqual(exhibitLayout(await measure(page)), exhibitLayout(baseline));
                                    await setInsets(page, none);
                                    report.comparisons.push({ ...detail, width, height, small, matchesPreviousFixedPadding: true });
                                }
                                if (insets === safe && reducedMotion === 'reduce' && language === 'ja') {
                                    await page.screenshot({ path: `${output}/${entry}-step${selected ? 3 : 0}-${width}-${height}.png` });
                                }
                            }
                        }
                    }
                    await page.evaluate(async module => (await import(module)).setLanguage('ja'), sharedModule);
                    await page.getByRole('button', { name: '戻る', exact: true }).click();
                    await page.waitForSelector('.GalleryZoom', { state: 'detached' });
                    }
                    await page.setViewportSize({ width: 667, height: 375 }); await settle(page);
                    for (const [index, id] of cards.entries()) {
                        const target = page.locator(`${source}[data-grade="${id[0]}"]`).nth(index % 2);
                        await target.click(); await ready(page);
                        const layout = await measure(page); check(layout, 667, 375, safe, { entry, reducedMotion, id });
                        assert.equal(layout.ribbon, index % 2);
                        const color = await target.evaluate(node => ['--frame-outer', '--frame-inner'].map(key => getComputedStyle(node).getPropertyValue(key).trim()));
                        assert.deepEqual(layout.colors, color);
                        await setInsets(page, none); const baseline = await measure(page); await setInsets(page, safe);
                        for (let i = 1; i < layout.ratios.length; i++) assert.ok(Math.abs(layout.ratios[i] - baseline.ratios[i]) < .002);
                        assert.ok(layout.frame.width < baseline.frame.width, 'safe area reduces available exhibit space');
                        report.representatives.push({ entry, reducedMotion, id, step: index % 2 ? 3 : 0, layout });
                        await page.getByRole('button', { name: '戻る', exact: true }).click();
                        await page.waitForSelector('.GalleryZoom', { state: 'detached' });
                    }
                    // Keep a nonzero list offset through detail/zoom and both return paths.
                    const scrollSelector = entry === 'gallery' ? '.GalleryViewport' : '.RecordsViewport';
                    await page.locator(scrollSelector).evaluate(node => { node.scrollLeft = 80; node.scrollTop = 80; });
                    await page.locator(scrollSelector).evaluate((scroller, selector) => {
                        const viewport = scroller.getBoundingClientRect();
                        const target = [...scroller.querySelectorAll(selector)].find(node => {
                            const r = node.getBoundingClientRect();
                            return r.left >= viewport.left && r.right <= viewport.right && r.top >= viewport.top && r.bottom <= viewport.bottom;
                        });
                        if (!target) throw Error('No fully visible exhibit for scroll preservation');
                        target.dataset.testScrollTarget = 'true';
                    }, source);
                    const visible = page.locator('[data-test-scroll-target="true"]');
                    await visible.click(); await ready(page);
                    const offset = await page.locator(scrollSelector).evaluate(node => [node.scrollLeft, node.scrollTop]);
                    assert.ok(offset.some(value => value > 0));
                    assert.ok(await page.locator(entry === 'gallery' ? '.GalleryFooter' : '.RecordsMetrics').evaluate(node => node.inert));
                    const back = page.getByRole('button', { name: '戻る', exact: true });
                    const card = page.getByRole('button', { name: 'カード表示', exact: true });
                    await card.click(); await page.waitForSelector('.GameCardDetail');
                    await page.getByRole('button', { name: '閉じる', exact: true }).click();
                    assert.equal(await page.locator('.GalleryZoom').count(), 1);
                    await page.setViewportSize({ width: 375, height: 667 }); await settle(page);
                    check(await measure(page), 375, 667, safe, { entry, reducedMotion, rotation: true });
                    await page.setViewportSize({ width: 667, height: 375 }); await settle(page);
                    await page.mouse.wheel(0, 200); await settle(page);
                    assert.deepEqual(await page.locator(scrollSelector).evaluate(node => [node.scrollLeft, node.scrollTop]), offset);
                    await back.click(); await page.waitForSelector('.GalleryZoom', { state: 'detached' });
                    assert.deepEqual(await page.locator(scrollSelector).evaluate(node => [node.scrollLeft, node.scrollTop]), offset);
                    await visible.click(); await ready(page);
                    await page.locator('.GalleryZoomViewport').click({ position: { x: 1, y: 1 } });
                    await page.waitForSelector('.GalleryZoom', { state: 'detached' });
                    assert.deepEqual(await page.locator(scrollSelector).evaluate(node => [node.scrollLeft, node.scrollTop]), offset);
                    assert.equal(await page.locator(entry === 'gallery' ? '.GalleryFooter' : '.RecordsMetrics').evaluate(node => node.inert), false);
                    report.interactions.push({ entry, reducedMotion, offset, detailReturn: true, buttonReturn: true, backgroundReturn: true, rotation: true, backgroundInert: true });
                    await setInsets(page, none);
                    await page.getByRole('button', { name: 'メニューに戻る', exact: true }).click();
                }
                assert.equal(await page.evaluate(() => localStorage.getItem('MyPalette')), storage, 'zoom operations preserve saved records/settings');
                assert.deepEqual(errors, []);
            } finally { await context.close(); }
        }
        report.passed = true;
        console.log(`PASS: ${report.cases.length} simulated layouts, ${report.comparisons.length} unchanged-padding comparisons, ${report.representatives.length} grade/step exhibits, ${report.interactions.length} interaction sequences`);
    } finally {
        fs.writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2));
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
