const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = 'tmp_personal_records';
const sharedModule = new URL(`@fs/${require('node:path').resolve(__dirname, '../../../GameWorksOAK/src/lib/core/i18n.js').replaceAll('\\', '/')}`, base).href;
const setLanguage = (page, language) => page.evaluate(async ({ module, language }) => (await import(module)).setLanguage(language), { module: sharedModule, language });
const sizes = [[1200, 800], [768, 1024], [1024, 768], [375, 667], [667, 375], [375, 553], [667, 285], [390, 844], [844, 390]];
fs.mkdirSync(directory, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const report = [];
    try {
        for (const reducedMotion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ reducedMotion, hasTouch: true });
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
            await page.route(/\/src\/main\.js(?:\?.*)?$/, async route => {
                const response = await route.fetch();
                await route.fulfill({ response, body: (await response.text()).replace('activeGame = mountGame(', 'activeGame = window.recordsTestGame = mountGame(')
                    + '\nwindow.recordsStore = { loadGalleryRecords, saveGalleryResult };' });
            });
            await page.goto(base);
            assert.equal(await page.getByRole('button', { name: '記録', exact: true }).count(), 0);
            assert.equal(await page.getByRole('button', { name: 'ギャラリー', exact: true }).count(), 0);
            await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
            await page.waitForFunction(() => window.recordsTestGame?.session.game.state.phase === 'play' &&
                !window.recordsTestGame.session.game.state.rollRequest && document.querySelector('[data-game-end-day]')?.disabled === false,
            null, { timeout: 90000 });
            await page.evaluate(() => {
                const state = window.recordsTestGame.session.game.state; state.credit = 1;
                for (const die of state.dice) { die.used = false; die.faces[die.current] = { color: 'red', material: 'brush' }; }
            });
            await page.locator('[data-game-end-day]').click();
            const confirmation = page.getByRole('button', { name: '仕事を終える', exact: true });
            if (await confirmation.count()) await confirmation.click();
            await page.waitForFunction(() => document.querySelector('.ResultJournal')?.inert === false, null, { timeout: 30000 }).catch(async error => {
                console.error(await page.evaluate(() => ({ phase: window.recordsTestGame.session.game.state.phase,
                    result: document.querySelector('.ResultScreen')?.outerHTML.slice(0, 1000) })));
                await page.screenshot({ path: `${directory}/failure.png` }); throw error;
            });
            const read = () => page.evaluate(() => window.recordsStore.loadGalleryRecords());
            assert.equal((await read()).totalGames, 1);
            assert.equal((await read()).results[0].maxCredit, 3);
            await page.getByRole('button', { name: '終了', exact: true }).click();
            assert.equal(await page.getByRole('button', { name: 'ギャラリー', exact: true }).count(), 1);
            await page.getByRole('button', { name: '記録', exact: true }).click();
            await page.waitForSelector('.RecordsScreen');
            assert.equal(await page.locator('.RecordsContent .RecordsRow').count(), 1);
            assert.equal(await page.locator('.RecordsList').evaluate(node => getComputedStyle(node).boxShadow), 'none');
            assert.equal(await page.locator('.RecordsList').evaluate(node => node.classList.contains('texture-tinted')), true);
            assert.equal(await page.locator('.RecordsList .ScrollBar').evaluate(node => node.classList.contains('texture-recessed')), true);
            assert.equal(await page.locator('.RecordsList .ScrollThumb').evaluate(node => node.classList.contains('texture-painted')), true);
            assert.equal(await page.locator('.RecordsList .ScrollBar').evaluate(node => getComputedStyle(node).borderRadius), '8px');
            assert.equal(await page.locator('.RecordsList .ScrollThumb').evaluate(node => getComputedStyle(node).borderRadius), '6px');
            await page.reload(); assert.equal((await read()).totalGames, 1);
            assert.equal(await page.getByRole('button', { name: '記録', exact: true }).count(), 1);
            assert.equal(await page.getByRole('button', { name: 'ギャラリー', exact: true }).count(), 1);
            // Populate isolated browser storage with synthetic results for ranking and rate layout.
            await page.evaluate(async () => {
                const { saveGalleryResult } = window.recordsStore;
                const { saveDiceListPreferences } = await import('./src/game/diceListPreferences.js');
                saveDiceListPreferences({ x: 17, y: 23 }, null);
                for (let i = 0; i < 17; i++) saveGalleryResult({ maxCredit: 3 + i, fame: 10 + i, day: 20 - i, shipped: Array(i % 4).fill({ id: 'A01', step: 3 }),
                    journal: { requests: ['A01', 'B02', 'C03', 'A04'].map((id, index) => ({ card: { id, step: index % 4 } })), progress: [], declines: [], credit: null } });
            });
            await page.reload();
            await page.evaluate(async () => {
                window.recordsStore.saveGalleryResult({ maxCredit: 0, fame: -1, day: 0, shipped: [],
                    journal: { requests: [{ card: { id: 'A01', step: 0 } }], progress: [], declines: [], credit: null } });
            });
            await page.getByRole('button', { name: '記録', exact: true }).click();
            await page.waitForSelector('.RecordsScreen');
            for (const language of ['ja', 'en']) {
                await setLanguage(page, language);
                for (const [width, height] of sizes) {
                    await page.setViewportSize({ width, height });
                    for (const [index, label] of (language === 'ja' ? ['獲得名声', '営業日数', '出荷数', '最大信用'] : ['Fame earned', 'Days in business', 'Paintings shipped', 'Peak credit']).entries()) {
                        await page.locator('.RecordsMetrics').getByRole('button', { name: label, exact: true }).click();
                        assert.equal(await page.locator('.RecordsContent .RecordsRow').count(), 10);
                        assert.equal(await page.locator('[data-order="19"]').count(), 0);
                        const layout = await page.evaluate(() => {
                            const screen = document.querySelector('.RecordsScreen'), viewport = document.querySelector('.RecordsViewport');
                            const rect = screen.getBoundingClientRect();
                            const clipped = [...document.querySelectorAll('.RecordsKinds, .RecordsMetrics, .RecordsFooter')].some(node => {
                                const box = node.getBoundingClientRect(); return box.left < rect.left || box.right > rect.right || box.bottom > rect.bottom;
                            });
                            return { clipped, overflow: screen.scrollWidth > screen.clientWidth + 1, scrollable: viewport.scrollHeight > viewport.clientHeight,
                                viewportHeight: viewport.clientHeight };
                        });
                        assert.equal(layout.clipped, false, JSON.stringify({ width, height, language, layout }));
                        assert.equal(layout.overflow, false, JSON.stringify({ width, height, language, layout }));
                        assert.ok(layout.viewportHeight > 25, JSON.stringify({ width, height, language, layout }));
                        if (width > 900) {
                            assert.ok(await page.evaluate(() => {
                                const list = document.querySelector('.RecordsList').getBoundingClientRect();
                                const heading = document.querySelector('.RecordsHeadings').getBoundingClientRect();
                                return Math.abs(list.right - heading.right - 1) < 1;
                            }), 'ヘッダーの背景が右端まで連続する');
                            const alignment = await page.evaluate(() => {
                                const headers = [...document.querySelector('.RecordsHeadings').children];
                                const cells = [...document.querySelector('.RecordsContent .RecordsRow').children];
                                return headers.map((header, column) => {
                                    const a = header.getBoundingClientRect(), b = cells[column].getBoundingClientRect();
                                    const textAlign = getComputedStyle(header).textAlign;
                                    return { column, offset: Math.abs(a.left - b.left), widthDifference: Math.abs(a.width - b.width), textAlign,
                                        bodyAlign: getComputedStyle(cells[column]).textAlign };
                                });
                            });
                            for (const cell of alignment) {
                                assert.ok(cell.offset < 1 && cell.widthDifference < 1, JSON.stringify({ width, language, cell }));
                                assert.equal(cell.textAlign, 'center');
                                assert.equal(cell.bodyAlign, 'center');
                            }
                            assert.equal(await page.locator('.RecordPaintings').first().evaluate(node => getComputedStyle(node).justifyContent), 'center');
                        }
                        await page.locator('.RecordsViewport').evaluate(node => { node.scrollTop = node.scrollHeight; });
                        assert.ok(await page.locator('.RecordsViewport').evaluate(node => Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop) < 2));
                        if (index === 0) {
                            await page.locator('.RecordsViewport').evaluate(node => { node.scrollTop = 0; });
                            await page.screenshot({ path: `${directory}/ranking-${language}-${reducedMotion}-${width}-${height}.png` });
                            const thumbnail = page.locator('.RecordPainting').first();
                            assert.equal(await thumbnail.locator('.GalleryFrame .FrameEdge').count(), 4);
                            const sources = await thumbnail.locator('.PaintingImage').evaluateAll(images => images.map(image => image.src));
                            await thumbnail.tap();
                            await page.waitForFunction(() => document.querySelector('.GalleryZoomControls')?.inert === false);
                            assert.deepEqual(await page.locator('.GalleryZoomArtwork .PaintingImage').evaluateAll(images => images.map(image => image.src)), sources);
                            assert.equal(await page.locator('.GalleryStatistic').count(), 3);
                            assert.equal(await page.locator('.RecordsMetrics').evaluate(node => node.inert), true);
                            const cardLabel = language === 'ja' ? 'カード表示' : 'Show card';
                            const closeLabel = language === 'ja' ? '閉じる' : 'Close';
                            const backLabel = language === 'ja' ? '戻る' : 'Back';
                            await page.getByRole('button', { name: cardLabel, exact: true }).click();
                            await page.locator('.GameCardDetail').getByRole('button', { name: closeLabel, exact: true }).click();
                            assert.equal(await page.locator('.GalleryZoom').count(), 1);
                            await page.getByRole('button', { name: backLabel, exact: true }).click();
                            await page.waitForSelector('.GalleryZoom', { state: 'detached' });
                            assert.equal(await page.locator('.RecordsMetrics').evaluate(node => node.inert), false);
                        }
                        report.push({ language, reducedMotion, width, height, index, layout });
                    }
                }
            }
            await page.setViewportSize({ width: 375, height: 553 });
            const scroller = page.locator('.RecordsViewport');
            await scroller.evaluate(node => { node.scrollTop = 0; });
            const area = await scroller.boundingBox();
            await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
            await page.mouse.wheel(0, 350);
            await page.waitForFunction(() => document.querySelector('.RecordsViewport').scrollTop > 0);
            await scroller.evaluate(node => { node.scrollTop = 0; });
            const touch = await context.newCDPSession(page);
            const x = area.x + area.width / 2, y = area.y + area.height * .8;
            await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            for (let index = 1; index <= 10; index++) await touch.send('Input.dispatchTouchEvent', {
                type: 'touchMove', touchPoints: [{ x, y: y - area.height * .6 * index / 10 }],
            });
            await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await page.waitForFunction(() => document.querySelector('.RecordsViewport').scrollTop > 0);
            await touch.detach();
            const track = await page.locator('.RecordsList .ScrollBar').boundingBox();
            await page.mouse.click(track.x + track.width / 2, track.y + track.height - 2);
            await page.waitForFunction(() => {
                const node = document.querySelector('.RecordsViewport');
                return Math.abs(node.scrollHeight - node.clientHeight - node.scrollTop) < 2;
            });
            await setLanguage(page, 'ja');
            await page.getByRole('button', { name: 'メニューに戻る', exact: true }).click();
            await page.getByRole('button', { name: 'ギャラリー', exact: true }).click();
            for (const [width, height] of sizes) {
                await page.setViewportSize({ width, height });
                await page.locator('.GalleryExhibit').first().click();
                await page.waitForFunction(() => document.querySelector('.GalleryZoomControls')?.inert === false);
                assert.equal(await page.locator('.GalleryStatistic').count(), 3);
                for (const language of ['en', 'ja']) {
                    await setLanguage(page, language);
                    assert.equal(await page.locator('.GalleryStatistic').evaluateAll(rows => rows.some(row => row.scrollWidth > row.clientWidth + 1)), false,
                        `gallery rate text overflow: ${language} ${width}x${height}`);
                }
                const plaques = await page.locator('.GalleryZoomPlaques').evaluate(node => {
                    const [a, b] = [...node.children].map(child => child.getBoundingClientRect());
                    return { gap: b.left - a.right, heightDifference: Math.abs(a.height - b.height), bottom: b.bottom, viewport: innerHeight };
                });
                assert.ok(plaques.gap > 0 && plaques.heightDifference < 1 && plaques.bottom < plaques.viewport, JSON.stringify(plaques));
                await page.screenshot({ path: `${directory}/gallery-${reducedMotion}-${width}-${height}.png` });
                await page.getByRole('button', { name: 'カード表示', exact: true }).click();
                await page.locator('.GameCardDetail [data-close-detail]').count().then(async count => {
                    if (count) await page.locator('.GameCardDetail [data-close-detail]').click();
                    else await page.locator('.GameCardDetail').getByRole('button', { name: '閉じる', exact: true }).click();
                });
                await page.getByRole('button', { name: '戻る', exact: true }).click();
                await page.waitForSelector('.GalleryZoom', { state: 'detached' });
            }
            const records = await read(); assert.equal(records.totalGames, 19);
            assert.ok(records.results.length <= 40);
            assert.equal(await page.evaluate(async () => (await import('./src/game/diceListPreferences.js')).loadDiceListPreferences().position.x), 17);
            await page.getByRole('button', { name: 'メニューに戻る', exact: true }).click();
            await page.getByRole('button', { name: 'ゲーム開始', exact: true }).click();
            await page.waitForFunction(() => window.recordsTestGame?.session.game.state.phase === 'play', null, { timeout: 90000 });
            assert.equal((await read()).totalGames, 19, '再開始時に加算しない');
            assert.deepEqual(errors, []);
            await context.close();
        }
        fs.writeFileSync(`${directory}/report.json`, JSON.stringify(report, null, 2));
        console.log(`PASS: ${report.length} ranking layouts; gallery, finalization, reload, independent preferences`);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
