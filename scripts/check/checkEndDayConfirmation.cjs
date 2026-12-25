const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { diceListReviewFixture } = require('../lib/diceListReviewFixture.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_end_day_confirmation';
fs.mkdirSync(output, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' });
        const errors = []; page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
        page.on('requestfailed', r => console.error('REQUEST',r.url(),r.failure()));
        page.on('console', m => {if(m.type()==='error')console.error('CONSOLE',m.text());});
        await page.route(base, route => route.fulfill({ contentType: 'text/html', body: diceListReviewFixture() }));
        await page.goto(base);
        await page.waitForFunction(() => window.review && review.session.game.state.phase === 'play' && !review.session.game.task, null, { timeout: 30000 }).catch(async error => { console.error(await page.evaluate(() => ({text:document.body.innerText, phase:window.review?.session.game.state.phase, task:!!window.review?.session.game.task, roll:window.review?.session.game.state.rollRequest}))); throw error; });
        assert.equal(await page.locator('#version').textContent(), 'v' + require('../../package.json').version);
        async function prepare(mode) {
            await page.evaluate(mode => {
                const game = review.session.game, s = game.state;
                for (const card of s.hand) { game.step(card).goals = [{ color: 'blue' }]; game.step(card).playEffects = []; }
                s.rerolls = mode === 'none' || mode === 'effect' ? 0 : 1;
                s.dice.forEach(d => { d.used = false; d.faces = d.faces.map(() => ({ color: 'red', material: 'brush' })); });
                if (mode === 'achievable') game.step(s.hand[0]).goals = [{ color: 'red' }];
                if (mode === 'effect') game.step(s.hand[0]).playEffects = [{ type: 'gainRerolls', count: 1 }];
                reviewRefresh();
            }, mode);
        }
        const messages = { ja: ['達成可能なカードがあります', 'リロールできます', '着手時効果を持つカードがあります'],
            en: ['Some cards can be completed', 'You can reroll', 'Some cards have effects when played'] };
        for (const lang of ['ja', 'en']) {
            await page.evaluate(lang => localStorage.setItem('gameworks_portal_lang', lang), lang);
            for (const [width, height] of [[1200, 800], [800, 1200], [390, 844], [844, 390]]) {
                await page.setViewportSize({ width, height });
                for (const [index, mode] of ['achievable', 'reroll', 'effect'].entries()) {
                    await prepare(mode);
                    const before = await page.evaluate(() => JSON.stringify(review.session.game.state));
                    await page.locator('[data-game-end-day]').click();
                    const dialog = page.locator('.GameConfirmation');
                    assert.equal(await page.locator('.GameConfirmationOverlay').evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(23, 19, 15, 0.25)');
                    assert.equal(await page.locator('body').evaluate(node => getComputedStyle(node).getPropertyValue('--ui-scrim').trim()), '#17130fe0');
                    assert.equal(await dialog.locator('p').textContent(), messages[lang][index]);
                    assert.deepEqual(await dialog.locator('button').allTextContents(), lang === 'ja' ? ['戻る', '仕事を終える'] : ['Back', 'Finish work']);
                    assert(await page.locator('main').evaluate(root => [...root.children].filter(n => !n.classList.contains('GameConfirmationOverlay')).every(n => n.inert)));
                    await page.keyboard.press('Escape'); assert.equal(await dialog.count(), 1);
                    const box = await dialog.boundingBox();
                    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
                    await page.screenshot({ path: `${output}/${lang}-${mode}-${width}.png` });
                    await dialog.locator('button').first().click();
                    assert.equal(await page.evaluate(() => JSON.stringify(review.session.game.state)), before);
                    assert(await page.locator('main').evaluate(root => [...root.children].every(n => !n.inert)));
                }
            }
        }
        await page.evaluate(() => localStorage.setItem('gameworks_portal_lang', 'ja'));
        await prepare('achievable');
        await page.getByRole('button', { name: 'すべてリロール', exact: false }).click();
        assert.equal(await page.locator('.GameConfirmation p').textContent(), messages.ja[0]);
        assert.equal(await page.locator('.GameConfirmationOverlay').evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(23, 19, 15, 0.25)');
        await page.screenshot({ path: `${output}/ja-reroll-light.png` });
        await page.keyboard.press('Escape'); assert.equal(await page.locator('.GameConfirmation').count(), 1);
        await page.locator('.GameConfirmation button').first().click();
        await prepare('reroll');
        await page.locator('[data-game-end-day]').click();
        await page.locator('.GameConfirmation button').last().click();
        assert.equal(await page.locator('.GameConfirmationOverlay').count(), 0);
        await page.waitForFunction(() => review.session.game.state.day === 2 && review.session.game.state.phase === 'play' && !review.session.game.task, null, { timeout: 60000 });
        await prepare('none');
        assert(await page.locator('[data-game-end-day]').evaluate(n => n.classList.contains('state-attention')));
        await page.locator('[data-game-end-day]').click();
        assert.equal(await page.locator('.GameConfirmationOverlay').count(), 0);
        await page.waitForFunction(() => review.session.game.state.day === 3, null, { timeout: 60000 });
        assert.deepEqual(errors, []);
        console.log('PASS: v' + require('../../package.json').version + ', 24 localized dialog cases, A/B and narrow viewports, Escape, inert restoration, reroll regression, confirmed day end, attention and direct day end');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
