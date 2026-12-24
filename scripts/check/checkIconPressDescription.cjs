const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { holdIcon } = require('../lib/holdIcon.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';

(async () => {
    fs.mkdirSync('tmp_icon_press', { recursive: true });
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        for (const reducedMotion of ['reduce', 'no-preference']) for (const language of ['ja', 'en']) {
            const page = await browser.newPage({ hasTouch: true, reducedMotion });
            const errors = []; page.on('pageerror', error => errors.push(error.message));
            await page.addInitScript(lang => localStorage.setItem('gameworks_portal_lang', lang), language);
            await page.route(base, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `
                <body class="theme-atelier"><div id="host"></div><dialog></dialog><script type="module">
                import './src/ui/theme.css'; import './src/ui/textures.css';
                import { paintingIcons, releasePaintingIcons } from './src/cardIcons.js';
                const effect={type:'changeSpecialFace',face:'temporaryAirbrush1'};
                window.fill=()=>{const host=document.querySelector('#host');releasePaintingIcons(host);host.replaceChildren(paintingIcons([effect],'effect'));};
                window.modal=()=>{const d=document.querySelector('dialog');d.append(paintingIcons([effect],'effect'));d.showModal();};
                window.addEventListener('pointerdown',event=>window.lastPointer=event.pointerId,true);
                window.fill();
                </script>` }));
            await page.goto(base);
            const anchor = page.locator('#host .CardIcon').first();
            const tip = page.locator('.EffectDetails');
            for (const [width, height] of [[1200,800],[800,1200],[390,844],[844,390],[667,285]]) {
                await page.setViewportSize({ width, height });
                for (const zoom of [.6, 1, 1.5]) {
                    await page.locator('#host').evaluate((host, scale) => host.style.zoom = scale, zoom);
                    await holdIcon(page, anchor, false, async () => {
                        assert.equal(await tip.locator('.EffectBodyRow').count(), 2);
                        const bounds = await tip.boundingBox();
                        assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= height);
                        assert(await tip.evaluate(node => node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth), 'all explanation text must fit');
                        if (zoom === 1) await page.screenshot({ path: `tmp_icon_press/${language}-${reducedMotion}-${width}x${height}.png` });
                    });
                    assert.equal(await tip.locator('.EffectBodyRow').count(), 1);
                    await page.mouse.move(width-1, height-1); assert.equal(await tip.count(), 0);
                    await holdIcon(page, anchor, true, async () => assert.equal(await tip.locator('.EffectBodyRow').count(), 2));
                    assert.equal(await tip.count(), 0);
                }
            }
            await page.setViewportSize({ width: 1200, height: 800 });
            for (const type of ['pointercancel', 'blur', 'scroll', 'visibilitychange']) {
                await holdIcon(page, anchor, true, async () => {
                    await page.evaluate(type => window.dispatchEvent(type === 'pointercancel'
                        ? new PointerEvent(type, { pointerId: 999 }) : new Event(type)), type);
                    if (type === 'pointercancel') {
                        // A different pointer must not cancel the active press.
                        assert.equal(await tip.count(), 1);
                        await anchor.dispatchEvent('pointercancel', { pointerId: await anchor.evaluate(() => window.lastPointer) });
                        assert.equal(await tip.count(), 0);
                    } else assert.equal(await tip.count(), 0);
                });
                assert.equal(await tip.count(), 0);
            }
            await holdIcon(page, anchor, false, async () => {
                await page.mouse.move(1199,799);
                assert.equal(await tip.count(), 0);
            });
            await holdIcon(page, anchor, true, async () => { await page.evaluate(() => window.fill()); assert.equal(await tip.count(), 0); });
            await page.evaluate(() => window.modal());
            const modalAnchor = page.locator('dialog .CardIcon').first();
            await holdIcon(page, modalAnchor, true, async () => {
                assert.equal(await page.locator('dialog .EffectDetails .EffectBodyRow').count(), 2);
                assert.equal(await tip.locator('[role="button"]').count(), 0);
            });
            assert.equal(await tip.count(), 0); assert.deepEqual(errors, []);
            await page.close();
        }
        console.log('PASS: ICON-01 mouse/touch, 5 viewports × 3 scales × 2 languages × 2 motion settings, bounds/text, cancellation, redraw, dialog');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
