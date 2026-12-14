const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = 'tmp_gallery';
fs.mkdirSync(directory, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const report = [];
    try {
        for (const reducedMotion of ['no-preference', 'reduce']) {
        const context = await browser.newContext({ reducedMotion, hasTouch: true });
        const page = await context.newPage();
        const errors = []; page.on('pageerror', error => errors.push(error.message));
        await page.route(/\/src\/main\.js(?:\?.*)?$/, async route => {
            const response = await route.fetch();
            await route.fulfill({ response, body: (await response.text()).replace('activeGame = mountGame(', 'activeGame = window.galleryTestGame = mountGame(') });
        });
        await page.goto(base);
        await page.waitForSelector('.TitleMenuButton');
        assert.equal(await page.getByRole('button', { name: 'ギャラリー', exact: true }).count(), 0);
        await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
        await page.waitForFunction(() => window.galleryTestGame?.session.game.state.phase === 'play' &&
            !window.galleryTestGame.session.game.state.rollRequest && document.querySelector('[data-game-end-day]')?.disabled === false,
        null, { timeout: 90000 });
        await page.evaluate(() => {
            const state = window.galleryTestGame.session.game.state;
            state.credit = 1;
            for (const die of state.dice) { die.used = false; die.faces[die.current] = { color: 'red', material: 'brush' }; }
        });
        await page.locator('[data-game-end-day]').click();
        const confirmation = page.getByRole('button', { name: '仕事を終える', exact: true });
        if (await confirmation.count()) await confirmation.click();
        await page.waitForFunction(() => document.querySelector('.ResultJournal')?.inert === false, null, { timeout: 30000 });
        assert.deepEqual(await page.evaluate(async () => {
            const { loadGalleryRecords } = await import('./src/game/galleryRecords.js');
            const records = loadGalleryRecords(); return { unlocked: records.unlocked, count: Object.keys(records.cards).length };
        }), { unlocked: true, count: 7 });
        await page.getByRole('button', { name: '終了', exact: true }).click();
        await page.getByRole('button', { name: 'ギャラリー', exact: true }).click();
        await page.waitForSelector('.GalleryScreen');
        assert.equal(await page.locator('.GalleryCard').count(), 7);
        await page.getByRole('button', { name: 'メニューに戻る', exact: true }).click();
        // Synthetic records for layout coverage; no owner's browser storage is used.
        await page.evaluate(async () => {
            const { saveGalleryResult } = await import('./src/game/galleryRecords.js');
            const settings = await (await fetch('./data/cards.json')).json();
            saveGalleryResult({ maxCredit: 3, fame: 10, day: 3, shipped: [], journal: { requests: settings.cards.map((card, index) => ({ card: { id: card.id, step: index % 4 } })), progress: [], declines: [], credit: null } });
        });
        await page.reload();
        await page.getByRole('button', { name: 'ギャラリー', exact: true }).click();
        await page.waitForSelector('.GalleryScreen');
        assert.equal(await page.locator('.GalleryCard').count(), 45);
        for (const [width, height] of [[1200, 800], [375, 667], [667, 375], [375, 553], [667, 285], [390, 844], [844, 390]]) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(150);
            const layout = await page.evaluate(() => {
                const viewport = document.querySelector('.GalleryViewport'), card = document.querySelector('.GalleryCard');
                const bounds = viewport.getBoundingClientRect();
                const exhibits = [...document.querySelectorAll('.GalleryCard')].slice(0, 2).map(node => {
                    const rect = node.getBoundingClientRect(), plaque = node.querySelector('.PaintingCertificate').getBoundingClientRect();
                    const art = node.querySelector('.PaintingArtwork').getBoundingClientRect();
                    const frame = node.querySelector('.GalleryFrame').getBoundingClientRect();
                    return { top: rect.top, bottom: rect.bottom, plaqueBottom: plaque.bottom, width: rect.width,
                        artHeight: art.height, artRatio: art.width / art.height, plaqueRatio: plaque.width / frame.width,
                        titleRatio: parseFloat(getComputedStyle(node.querySelector('.PaintingCertificateTitle')).fontSize) / frame.width };
                });
                return { top: bounds.top, bottom: bounds.bottom, scrollWidth: viewport.scrollWidth, width: viewport.clientWidth, exhibits };
            });
            for (const exhibit of layout.exhibits) {
                assert.ok(exhibit.top >= layout.top - 1 && exhibit.bottom <= layout.bottom + 1, JSON.stringify({ width, height, layout }));
                assert.ok(exhibit.plaqueBottom <= exhibit.bottom + 1, JSON.stringify({ width, height, layout }));
                assert.ok(exhibit.artHeight >= 24, JSON.stringify({ width, height, layout }));
                assert.ok(Math.abs(exhibit.artRatio - 1.5) < .03, JSON.stringify({ width, height, layout }));
                assert.ok(Math.abs(exhibit.plaqueRatio - .6 / .98) < .01, JSON.stringify({ width, height, layout }));
                assert.ok(Math.abs(exhibit.titleRatio - .035 / .98) < .002, JSON.stringify({ width, height, layout }));
            }
            assert.ok(layout.scrollWidth > layout.width);
            await page.screenshot({ path: `${directory}/${reducedMotion}-${width}-${height}.png` });
            report.push({ width, height, reducedMotion, layout });
        }
        await page.setViewportSize({ width: 1200, height: 800 });
        await page.waitForTimeout(150);
        const viewport = page.locator('.GalleryViewport'), box = await viewport.boundingBox();
        await page.mouse.move(box.x + box.width * .8, box.y + box.height / 2);
        await page.mouse.down(); await page.mouse.move(box.x + box.width * .2, box.y + box.height / 2, { steps: 12 }); await page.mouse.up();
        assert.ok(await viewport.evaluate(node => node.scrollLeft > 0));
        assert.equal(await page.locator('.GalleryZoom').count(), 0);
        const track = await page.locator('.GalleryScroll').boundingBox();
        await page.mouse.click(track.x + track.width - 3, track.y + track.height / 2);
        assert.ok(await viewport.evaluate(node => Math.abs(node.scrollWidth - node.clientWidth - node.scrollLeft) <= 1));
        await viewport.evaluate(node => { node.scrollLeft = 0; });
        const touch = await context.newCDPSession(page);
        const x = box.x + box.width * .8, y = box.y + box.height / 2;
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let index = 1; index <= 10; index++) await touch.send('Input.dispatchTouchEvent', {
            type: 'touchMove', touchPoints: [{ x: x - box.width * .5 * index / 10, y }],
        });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        assert.ok(await viewport.evaluate(node => node.scrollLeft > 0)); await touch.detach();
        assert.equal(await page.locator('.GalleryZoom').count(), 0);
        assert.ok(await page.locator('.GalleryRoomTile').count() > 1);
        await viewport.evaluate(node => { node.scrollLeft = 0; });
        await page.locator('.GalleryExhibit').first().click();
        await page.waitForSelector('.GalleryZoom');
        if (reducedMotion === 'no-preference') {
            const motion = await page.locator('.GalleryZoomFrame').evaluate(frame => {
                const animation = frame.getAnimations()[0];
                if (!animation) return null;
                animation.pause(); animation.currentTime = 160;
                const width = frame.getBoundingClientRect().width;
                animation.finish(); return { duration: animation.effect.getTiming().duration, width, targetWidth: frame.offsetWidth };
            });
            assert.ok(motion); assert.equal(motion.duration, 320); assert.ok(motion.width < motion.targetWidth);
        }
        await page.waitForSelector('.GalleryZoom:not([data-motion])');
        for (const [width, height] of [[1200, 800], [375, 667], [667, 285], [844, 390]]) {
            await page.setViewportSize({ width, height });
            const bounds = await page.locator('.GalleryZoomArtwork').boundingBox();
            assert.ok(Math.abs(bounds.width / bounds.height - 1.5) < .01, JSON.stringify({ width, height, bounds }));
            const fits = await page.locator('.GalleryZoomFrame').evaluate(frame => {
                const viewport = frame.parentElement.getBoundingClientRect(), rect = frame.getBoundingClientRect();
                return rect.width <= viewport.width * .9 + 1 && rect.height <= viewport.height * .9 + 1;
            });
            assert.ok(fits);
        }
        await page.setViewportSize({ width: 1200, height: 800 });
        await page.screenshot({ path: `${directory}/${reducedMotion}-zoom.png` });
        await page.getByRole('button', { name: 'カード表示', exact: true }).click();
        await page.waitForSelector('.GameCardDetail');
        await page.getByRole('button', { name: '閉じる', exact: true }).click();
        for (const selector of ['.GalleryZoomArtwork', '.GalleryZoomFrame > .GalleryExhibit > .GalleryFrame', '.GalleryZoomFrame .PaintingCertificate']) {
            await page.locator(selector).click();
            await page.waitForSelector('.GameCardDetail');
            await page.locator('.GameCardDetail .PaintingName').click();
            assert.equal(await page.locator('.GameCardDetail').count(), 1);
            await page.locator('.GameCardDetail').click({ position: { x: 2, y: 2 } });
            assert.equal(await page.locator('.GameCardDetail').count(), 0);
            assert.equal(await page.locator('.GalleryZoom').count(), 1, 'outside detail returns to zoom');
        }
        await page.locator('.GalleryZoomViewport').click({ position: { x: 2, y: 2 } });
        await page.waitForSelector('.GalleryZoom', { state: 'detached' });
        await page.locator('.GalleryExhibit').first().click();
        await page.waitForSelector('.GalleryZoom:not([data-motion])');
        await page.getByRole('button', { name: '戻る', exact: true }).click();
        if (reducedMotion === 'no-preference') {
            assert.equal(await page.locator('.GalleryZoom').getAttribute('data-motion'), 'closing');
        }
        await page.waitForSelector('.GalleryZoom', { state: 'detached' });
        await page.getByRole('button', { name: 'メニューに戻る', exact: true }).click();
        await page.waitForSelector('.TitleScreen:not([hidden])');
        assert.equal(await page.locator('.GalleryScreen').count(), 0);
        await page.locator('.SettingsButton').click();
        await page.locator('[data-language="en"]').click(); await page.locator('.SettingsClose').click();
        await page.getByRole('button', { name: 'Gallery', exact: true }).click();
        await page.getByRole('button', { name: 'Return to menu', exact: true }).waitFor();
        await page.setViewportSize({ width: 667, height: 285 });
        await page.screenshot({ path: `${directory}/${reducedMotion}-english-short.png` });
        await page.locator('.GalleryExhibit').first().click();
        await page.getByRole('button', { name: 'Show card', exact: true }).click();
        await page.getByRole('button', { name: 'Close', exact: true }).click();
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        await page.getByRole('button', { name: 'Return to menu', exact: true }).click();
        await page.route(/\/assets\/paintings\/.*\.png/, route => route.abort());
        await page.reload();
        await page.getByRole('button', { name: 'Gallery', exact: true }).click();
        await page.waitForSelector('.GalleryCard img.state-unavailable', { state: 'attached' });
        await page.locator('.GalleryExhibit').first().click();
        await page.waitForSelector('.GalleryZoom img.state-unavailable', { state: 'attached' });
        await page.getByRole('button', { name: 'Back', exact: true }).click();
        await page.getByRole('button', { name: 'Return to menu', exact: true }).click();
        assert.deepEqual(errors, []);
        await context.close();
        console.log(JSON.stringify({ reducedMotion, errors }));
        }
        fs.writeFileSync(`${directory}/report.json`, JSON.stringify({ browser: browser.version(), report }, null, 2));
        console.log(JSON.stringify({ passed: report.length }));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
