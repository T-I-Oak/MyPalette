const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3001/MyPalette/';
fs.mkdirSync('tmp_result_journal', { recursive: true });
async function instrument(page) {
    await page.route(/\/src\/main\.js(?:\?.*)?$/, async route => {
        const response = await route.fetch();
        const source = (await response.text())
            .replace('activeGame = mountGame(', 'window.resultPresentation = presentation; activeGame = window.resultGame = mountGame(')
            .replace('import.meta.hot.dispose(() => {', 'import.meta.hot.dispose(window.resultDispose = () => {');
        await route.fulfill({ response, body: source + '\nwindow.resultTest = {get screen(){return resultScreen;}, get layout(){return layoutScreen;}};' });
    });
    await page.route(/\/src\/game\/view\.js(?:\?.*)?$/, async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replace('return { session, dispose };', 'return { session, dispose, refresh: render };') });
    });
}
async function ready(page) {
    try { await page.waitForFunction(() => window.resultGame?.session.game.state.phase === 'play' &&
        !resultGame.session.game.state.rollRequest && !resultPresentation.cards.busy && document.querySelector('[data-game-end-day]:enabled'), null, { timeout: 90000 });
    } catch (error) {
        console.log(await page.evaluate(() => ({ state: window.resultGame?.session.game.state, busy: window.resultPresentation?.cards.busy, title: document.querySelector('.TitleScreen')?.hidden })));
        await page.screenshot({path:'tmp_result_journal/ready-failed.png'}); throw error;
    }
}
async function beginGame(page) {
    await page.goto(base); await page.locator('.TitleMenu button').first().click(); await ready(page);
}
async function endGame(page) {
    await page.evaluate(() => {
        const s = resultGame.session.game.state;
        s.credit = 1;
        for (const die of s.dice) { die.used = false; die.faces[die.current] = { color: 'red', material: 'brush' }; }
    });
    await page.locator('[data-game-end-day]').click();
    const confirmation = page.getByRole('button', { name: '仕事を終える', exact: true });
    if (await confirmation.count()) await confirmation.click();
    await page.waitForFunction(() => document.querySelector('.ResultJournal')?.inert === false, null, { timeout: 30000 });
}
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    const report = { browser: browser.version(), cases: [] };
    try {
        for (const motion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: motion, hasTouch: true });
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message)); await instrument(page);
            await beginGame(page); await endGame(page);
            const selected = await page.evaluate(async () => {
                const { loadGalleryRecords } = await import('./src/game/galleryRecords.js');
                const { cardName } = await import('./src/cardNames.js');
                const records = loadGalleryRecords(), entry = records.results.find(r => r.order === records.totalGames);
                return entry.paintings.map(c => cardName(c.id));
            });
            const labeled = await page.locator('.ResultJournal .JournalEvent').evaluateAll(rows => rows
                .filter(row => row.querySelector('.JournalRepresentative'))
                .map(row => row.querySelector('.JournalThumbnail').getAttribute('aria-label')));
            assert.deepEqual([...labeled].sort(), [...selected].sort());

            assert.equal(await page.locator('.LayoutContent').isVisible(), true);
            assert.equal(await page.locator('.ResultJournal .JournalPaintings').count(), 0);
            assert.equal(await page.locator('.ResultJournal .JournalCover.state-empty').count(), 1);
            assert.equal(await page.locator('.ResultJournal .JournalActions button').first().textContent(), 'シェア');
            await page.waitForFunction(() => !document.querySelector('.ResultJournal .JournalActions button').disabled);
            assert.equal(await page.evaluate(() => document.querySelector('.LayoutContent').inert), true);
            await page.keyboard.press('Escape'); assert.equal(await page.locator('.ResultJournal').count(), 1);
            await page.screenshot({ path: `tmp_result_journal/${motion}-initial.png` });
            await page.locator('.ResultJournal .JournalViewport').hover(); await page.mouse.wheel(0, 10000);
            await page.waitForFunction(() => document.querySelector('.ResultJournal .JournalViewport').scrollTop > 0);
            await page.locator('.ResultJournal .JournalThumbnail').first().scrollIntoViewIfNeeded();
            const top = await page.locator('.ResultJournal .JournalViewport').evaluate(node => node.scrollTop);
            await page.locator('.ResultJournal .JournalThumbnail').first().click();
            assert.equal(await page.locator('.GameCardDetail').count(), 1);
            assert.equal(await page.locator('.GameCardDetail .GameCardActions button').count(), 1);
            await page.locator('.GameCardDetail .GameCardActions button').click();
            assert.equal(await page.locator('.ResultJournal .JournalViewport').evaluate(node => node.scrollTop), top);
            assert.equal(await page.evaluate(() => document.querySelector('.LayoutContent').inert), true);
            await page.locator('body > .SettingsButton').click();
            await page.locator('[data-language="en"]').click(); await page.locator('.SettingsClose').click();
            assert.equal(await page.locator('.ResultJournal .JournalActions button').first().textContent(), 'Share');
            assert.equal(await page.locator('.ResultJournal .JournalViewport').evaluate(node => node.scrollTop), top);
            for (const size of require('../lib/viewportCases.cjs').journalViewports) {
                await page.setViewportSize(size);
                await page.locator('.ResultJournal .JournalActions button').nth(1).scrollIntoViewIfNeeded();
                const bounds = await page.locator('.ResultJournal').boundingBox();
                assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.y + bounds.height <= size.height + 1, JSON.stringify({ size, bounds }));
                await page.screenshot({ path: `tmp_result_journal/${motion}-${size.width}x${size.height}.png` });
            }
            await page.locator('.ResultJournal .JournalActions button').nth(1).click();
            assert.equal(await page.locator('.ResultScreen').count(), 0);
            await page.setViewportSize({ width: 1200, height: 800 });
            await page.locator('.TitleMenu button').first().click(); await ready(page);
            assert.equal(await page.evaluate(() => resultGame.session.game.state.day), 1);
            assert.equal(await page.locator('.ResultJournal').count(), 0);
            assert.deepEqual(errors, []);
            report.cases.push(`${motion}: engine ending, retained board, 0 shipments, recap, card detail, language, resizing, exit/restart`);
            await context.close();
        }
        const context = await browser.newContext(), page = await context.newPage();
        await instrument(page); await page.goto(base);
        let release;
        const waiting = new Promise(resolve => { release = resolve; });
        await page.route('**/data/cards.json', async route => { await waiting; await route.continue(); });
        await page.locator('.TitleMenu button').first().click();
        await page.waitForFunction(()=>document.querySelector('.TitleMenu button').disabled);
        await page.evaluate(()=>resultDispose()); release();
        await page.waitForTimeout(500);
        assert.equal(await page.locator('.InfoDay,.ResultScreen,.SettingsButton').count(),0);
        report.cases.push('HMR disposal during settings load does not mount a late session or restore a disposed settings button');
        await context.close();
        fs.writeFileSync('tmp_result_journal/report.json', JSON.stringify(report, null, 2));
        console.log(JSON.stringify(report));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
