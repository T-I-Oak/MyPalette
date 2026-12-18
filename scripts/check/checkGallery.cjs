const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = 'tmp_gallery';
fs.mkdirSync(directory, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const report = [];
    const swipes = [];
    try {
        for (const reducedMotion of ['no-preference', 'reduce']) {
        const context = await browser.newContext({ reducedMotion, hasTouch: true });
        const page = await context.newPage();
        const errors = []; page.on('pageerror', error => errors.push(error.message));
        await page.route(/\/src\/main\.js(?:\?.*)?$/, async route => {
            const response = await route.fetch();
            await route.fulfill({ response, body: (await response.text()).replace('activeGame = mountGame(', 'activeGame = window.galleryTestGame = mountGame(') });
        });
        await page.route(/\/src\/game\/gallerySizePreferences\.js(?:\?.*)?$/, async route => {
            const response = await route.fetch();
            const body = (await response.text()).replace('function saveGallerySize(size) {', `function saveGallerySize(size) {
                if (window.failGallerySizeSave) {
                    window.failGallerySizeSave = false;
                    throw new DOMException('Test write failure', 'QuotaExceededError');
                }`);
            await route.fulfill({ response, body });
        });
        await page.goto(base);
        await page.waitForSelector('.TitleMenuButton');
        await page.getByText(`v${require('../../package.json').version}`, { exact: true }).waitFor();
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
        const sizeGroup = page.getByRole('group', { name: '展示サイズ' });
        assert.equal(await sizeGroup.getByRole('button', { name: '中', pressed: true }).count(), 1);
        for (const [label, cells] of [['小', 9], ['中', 4], ['大', 1]]) {
            const choice = sizeGroup.getByRole('button', { name: label, exact: true });
            assert.equal(await choice.getAttribute('title'), null);
            assert.equal(await choice.getAttribute('tabindex'), '-1');
            const icon = choice.locator('.GallerySizeIcon');
            assert.equal(await icon.locator('span').count(), cells);
        }
        for (const key of ['Tab', 'Shift+Tab']) {
            await page.evaluate(() => document.activeElement?.blur());
            for (let step = 0; step < 4; step++) {
                await page.keyboard.press(key);
                assert.equal(await sizeGroup.locator('button:focus').count(), 0, key);
            }
        }
        // Keep the same gallery open across portrait/landscape changes and size selections.
        const sizes = [
            [1200, 800, 2], [375, 667, 2], [667, 375, 2], [375, 553, 2],
            [667, 285, 2], [390, 844, 2], [844, 390, 2], [240, 1000, 3],
        ];
        for (const [width, height, largeRows] of sizes) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(150);
            for (const [size, label, extraRows] of [['large', '大', 0], ['medium', '中', 1], ['small', '小', 2]]) {
                await sizeGroup.getByRole('button', { name: label, exact: true }).click();
                assert.equal(await sizeGroup.getByRole('button', { name: label, pressed: true }).count(), 1);
                const layout = await page.evaluate(() => {
                    const viewport = document.querySelector('.GalleryViewport');
                    const style = getComputedStyle(viewport.querySelector('.GalleryContent'));
                    const rows = style.gridTemplateRows.split(' ').length;
                    const bounds = viewport.getBoundingClientRect();
                    const screen = viewport.closest('.GalleryScreen').getBoundingClientRect();
                    const exhibits = [...viewport.querySelectorAll('.GalleryCard')].slice(0, rows).map(node => {
                        const rect = node.getBoundingClientRect(), plaque = node.querySelector('.PaintingCertificate').getBoundingClientRect();
                        const art = node.querySelector('.PaintingArtwork').getBoundingClientRect();
                        const frame = node.querySelector('.GalleryFrame').getBoundingClientRect();
                        return { top: rect.top, bottom: rect.bottom, plaqueBottom: plaque.bottom, width: rect.width,
                            height: rect.height, left: Math.min(rect.left, frame.left, plaque.left),
                            right: Math.max(rect.right, frame.right, plaque.right),
                            artHeight: art.height, artRatio: art.width / art.height, plaqueRatio: plaque.width / frame.width,
                            titleRatio: parseFloat(getComputedStyle(node.querySelector('.PaintingCertificateTitle')).fontSize) / frame.width };
                    });
                    return { top: bounds.top, bottom: bounds.bottom, rows,
                        leftClipInset: bounds.left - screen.left, rightClipInset: screen.right - bounds.right,
                        left: bounds.left + parseFloat(style.paddingLeft), right: bounds.right - parseFloat(style.paddingRight),
                        scrollWidth: viewport.scrollWidth, width: viewport.clientWidth, exhibits };
                });
                const details = JSON.stringify({ width, height, layout });
                assert.equal(layout.rows, largeRows + extraRows, details);
                assert.ok(Math.abs(layout.leftClipInset) <= 1 && Math.abs(layout.rightClipInset) <= 1, details);
                for (const exhibit of layout.exhibits) {
                    assert.ok(exhibit.left >= layout.left - 1 && exhibit.right <= layout.right + 1, details);
                    assert.ok(Math.abs(exhibit.width / exhibit.height - 1.1) < .01, details);
                    assert.ok(exhibit.top >= layout.top - 1 && exhibit.bottom <= layout.bottom + 1, JSON.stringify({ width, height, layout }));
                    assert.ok(exhibit.plaqueBottom <= exhibit.bottom + 1, JSON.stringify({ width, height, layout }));
                    assert.ok(exhibit.artHeight > 0, details);
                    assert.ok(Math.abs(exhibit.artRatio - 1.5) < .03, JSON.stringify({ width, height, layout }));
                    assert.ok(Math.abs(exhibit.plaqueRatio - .6 / .98) < .01, JSON.stringify({ width, height, layout }));
                    assert.ok(Math.abs(exhibit.titleRatio - .035 / .98) < .002, JSON.stringify({ width, height, layout }));
                }
                if (size === 'large') assert.ok(layout.scrollWidth > layout.width);
                const suffix = size === 'medium' ? '' : `-${size}`;
                await page.screenshot({ path: `${directory}/${reducedMotion}-${width}-${height}${suffix}.png` });
                report.push({ width, height, size, reducedMotion, layout });
            }
        }
        const narrowSizeGroup = await sizeGroup.boundingBox();
        const narrowReturn = page.getByRole('button', { name: 'メニューに戻る', exact: true });
        const narrowReturnBounds = await narrowReturn.boundingBox();
        assert.ok(narrowSizeGroup.y + narrowSizeGroup.height <= narrowReturnBounds.y);
        await narrowReturn.click();
        await page.waitForSelector('.TitleScreen:not([hidden])');
        assert.equal(await page.locator('.GalleryScreen').count(), 0);
        await page.getByRole('button', { name: 'ギャラリー', exact: true }).click();
        await sizeGroup.getByRole('button', { name: '小', pressed: true }).waitFor();
        await page.reload();
        await page.getByRole('button', { name: 'ギャラリー', exact: true }).click();
        await sizeGroup.getByRole('button', { name: '小', pressed: true }).waitFor();
        await page.setViewportSize({ width: 1200, height: 800 });
        const largeSize = sizeGroup.getByRole('button', { name: '大', exact: true });
        await page.evaluate(() => { window.failGallerySizeSave = true; });
        await largeSize.click();
        await page.locator('.GallerySizeStatus:visible').waitFor();
        assert.equal(await sizeGroup.getByRole('button', { name: '小', pressed: true }).count(), 1);
        await largeSize.click();
        await sizeGroup.getByRole('button', { name: '大', pressed: true }).waitFor();
        await page.locator('.GallerySizeStatus').waitFor({ state: 'hidden' });
        await page.waitForTimeout(150);
        const viewport = page.locator('.GalleryViewport'), box = await viewport.boundingBox();
        await page.mouse.move(box.x + box.width * .8, box.y + box.height / 2);
        await page.mouse.down(); await page.mouse.move(box.x + box.width * .2, box.y + box.height / 2, { steps: 12 }); await page.mouse.up();
        assert.ok(await viewport.evaluate(node => node.scrollLeft > 0));
        assert.equal(await page.locator('.GalleryZoom').count(), 0);
        const bar = page.getByRole('scrollbar', { name: 'ギャラリー' });
        assert.equal(await bar.getAttribute('aria-orientation'), 'horizontal');
        assert.equal(await bar.evaluate(node => getComputedStyle(node).borderRadius), '3px');
        assert.equal(await bar.locator('.ScrollThumb').evaluate(node => getComputedStyle(node).borderRadius), '2px');
        const track = await bar.boundingBox();
        await page.mouse.click(track.x + track.width - 3, track.y + track.height / 2);
        assert.ok(await viewport.evaluate(node => Math.abs(node.scrollWidth - node.clientWidth - node.scrollLeft) <= 1));
        const thumb = await bar.locator('.ScrollThumb').boundingBox();
        const thumbX = thumb.x + thumb.width / 2, thumbY = thumb.y + thumb.height / 2;
        const beforeThumb = await viewport.evaluate(node => node.scrollLeft);
        await page.mouse.move(thumbX, thumbY);
        await page.mouse.down();
        await page.mouse.move(thumbX - track.width / 4, thumbY, { steps: 6 });
        await page.mouse.up();
        const afterThumb = await viewport.evaluate(node => node.scrollLeft);
        assert.ok(afterThumb < beforeThumb);
        const arrows = page.locator('.GalleryScrollControls .ScrollArrow');
        assert.deepEqual(await arrows.evaluateAll(nodes => nodes.map(node => {
            const { color, backgroundColor } = getComputedStyle(node);
            return [color, backgroundColor];
        })), Array(2).fill(['rgb(255, 246, 223)', 'rgba(0, 0, 0, 0)']));
        await arrows.first().click();
        const afterLeft = await viewport.evaluate(node => node.scrollLeft);
        assert.ok(afterLeft < afterThumb);
        await arrows.last().click();
        assert.ok(await viewport.evaluate(node => node.scrollLeft) > afterLeft);
        await viewport.evaluate(node => { node.scrollLeft = 0; });
        const touch = await context.newCDPSession(page);
        const artwork = await page.locator('.GalleryViewport .PaintingArtwork').first().boundingBox();
        const x = Math.round(artwork.x + artwork.width / 2), y = Math.round(artwork.y + artwork.height / 2);
        const distance = Math.min(120, x - box.x - 10);
        assert.ok(distance >= 80);
        assert.ok(await viewport.evaluate((node, travel) => node.scrollWidth - node.clientWidth > travel, distance));
        await page.evaluate(({ x, y }) => {
            if (!document.elementFromPoint(x, y)?.closest('.GalleryExhibit')) throw Error('Touch must start on an exhibit');
            window.galleryPointerTrace = [];
            for (const type of ['pointerdown', 'gotpointercapture', 'lostpointercapture', 'pointermove', 'pointerup', 'pointercancel', 'click']) {
                document.querySelector('.GalleryViewport').addEventListener(type, event => {
                    window.galleryPointerTrace.push({ type, x: event.clientX, target: event.target.className });
                });
            }
        }, { x, y });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        const positions = [];
        for (let index = 1; index <= 6; index++) {
            const nextX = x - distance * index / 6;
            await touch.send('Input.dispatchTouchEvent', {
                type: 'touchMove', touchPoints: [{ x: nextX, y }],
            });
            await page.waitForFunction(expected => window.galleryPointerTrace.some(event =>
                event.type === 'pointermove' && Math.abs(event.x - expected) <= 1), nextX);
            positions.push(await viewport.evaluate(node => node.scrollLeft));
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForFunction(() => window.galleryPointerTrace.some(event => event.type === 'pointerup'));
        const trace = await page.evaluate(() => window.galleryPointerTrace);
        assert.ok(positions.every((position, index) => position > (positions[index - 1] ?? 0)), JSON.stringify({ positions, trace }));
        swipes.push({ reducedMotion, positions, trace });
        // Let Chromium's post-swipe tap suppression elapse before the independent tap.
        await page.waitForTimeout(800);
        assert.equal(await page.locator('.GalleryZoom').count(), 0);
        assert.ok(await page.locator('.GalleryRoomTile').count() > 1);
        await viewport.evaluate(node => { node.scrollLeft = 0; });
        await touch.detach();
        await page.locator('.GalleryExhibit').first().tap();
        await page.waitForSelector('.GalleryZoom', { timeout: 5000 }).catch(async error => {
            console.error('Tap trace:', await page.evaluate(() => window.galleryPointerTrace));
            throw error;
        });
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
        assert.ok(await sizeGroup.evaluate(group => {
            const footer = group.closest('footer');
            const selected = group.querySelector('[aria-pressed="true"]').getBoundingClientRect();
            const wasInert = footer.inert;
            footer.inert = false;
            try {
                const top = document.elementFromPoint(selected.x + selected.width / 2, selected.y + selected.height / 2);
                return Boolean(top?.closest('.GalleryZoom'));
            } finally {
                footer.inert = wasInert;
            }
        }), 'gallery zoom covers the selected size button');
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
        const englishSizeGroup = page.getByRole('group', { name: 'Exhibit size' });
        for (const name of ['Small', 'Medium', 'Large']) {
            const choice = englishSizeGroup.getByRole('button', { name, exact: true });
            assert.equal(await choice.getAttribute('title'), null);
        }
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
        if (reducedMotion === 'no-preference') {
            const mouseContext = await browser.newContext({ storageState: await context.storageState(), viewport: { width: 375, height: 667 } });
            try {
                const mousePage = await mouseContext.newPage();
                await mousePage.goto(base);
                await mousePage.getByRole('button', { name: 'Gallery', exact: true }).click();
                const group = mousePage.getByRole('group', { name: 'Exhibit size' });
                assert.ok(await mousePage.evaluate(() => matchMedia('(hover: hover)').matches));
                for (const name of ['Small', 'Medium', 'Large']) {
                    const choice = group.getByRole('button', { name, exact: true });
                    await choice.hover();
                    assert.ok(await choice.locator('.GallerySizeIcon').evaluate(icon => {
                        const outline = getComputedStyle(icon);
                        return outline.borderTopStyle === 'solid' && outline.borderTopColor === outline.color &&
                            [...icon.children].every(cell => {
                                const style = getComputedStyle(cell);
                                return style.borderRightStyle === 'solid' && style.borderRightColor === outline.color &&
                                    style.backgroundColor === 'rgba(0, 0, 0, 0)';
                            });
                    }), `${name} keeps visible grid lines on hover`);
                    if (name === 'Small') await mousePage.screenshot({ path: `${directory}/size-small-hover.png` });
                }
            } finally { await mouseContext.close(); }
        }
        await context.close();
        console.log(JSON.stringify({ reducedMotion, errors }));
        }
        fs.writeFileSync(`${directory}/report.json`, JSON.stringify({ browser: browser.version(), report, swipes }, null, 2));
        console.log(JSON.stringify({ passed: report.length }));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
