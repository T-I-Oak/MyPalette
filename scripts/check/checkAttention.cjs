const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { diceEffectSelectionFixture } = require('../lib/diceEffectSelectionFixture.cjs');
const { handStepReviewFixture } = require('../lib/handStepReviewFixture.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_attention';
fs.mkdirSync(output, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        async function load(fixture) {
            await page.unroute(base);
            await page.route(base, route => route.fulfill({ contentType: 'text/html', body: fixture() }));
            await page.goto(base);
            await page.waitForFunction(() => window.reviewScene && review.session.game.state.phase === 'play' &&
                !review.session.game.task && document.querySelector('.HandFixedActions button:enabled'), null, { timeout: 90000 });
            assert.equal(await page.locator('#version').textContent(), 'v' + require('../../package.json').version);
        }
        async function inspect(button, label) {
            await button.waitFor();
            const style = await button.evaluate(node => {
                const css = getComputedStyle(node);
                return { animation: css.animationName, outline: css.outlineStyle, width: css.outlineWidth,
                    color: css.outlineColor, offset: css.outlineOffset, shadow: css.boxShadow, transform: css.transform };
            });
            assert.equal(style.animation, 'none', label);
            assert.equal(style.outline, 'solid', label);
            assert.equal(style.width, '1px', label);
            assert.equal(style.color, 'rgb(73, 49, 13)', label);
            assert.match(style.shadow, /255, 218, 69/, label);
            assert(await button.evaluate(node => {
                const appearance = () => {
                    const css = getComputedStyle(node), box = node.getBoundingClientRect();
                    return JSON.stringify([css.color, css.backgroundImage, css.backgroundColor,
                        css.borderColor, css.transform, box.x, box.y, box.width, box.height, node.disabled]);
                };
                const before = appearance();
                node.classList.remove('state-attention');
                const unchanged = before === appearance();
                node.classList.add('state-attention');
                return unchanged;
            }), `${label}: attention preserves appearance and geometry`);
            const box = await button.boundingBox();
            const viewport = page.viewportSize();
            const extent = await button.evaluate(node => 4 * node.getBoundingClientRect().width / node.offsetWidth);
            await page.screenshot({ path: `${output}/${label}.png` });
            assert(box.x >= extent && box.y >= extent && box.x + box.width + extent <= viewport.width + 1 &&
                box.y + box.height + extent <= viewport.height + 1, `${label}: frame fits viewport ${JSON.stringify(box)}`);
        }
        async function sizes(button, label) {
            for (const [width, height] of [[1200, 900], [800, 1200], [390, 844]]) {
                await page.setViewportSize({ width, height });
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                await inspect(button, `${label}-${width}`);
            }
            await page.setViewportSize({ width: 1200, height: 900 });
        }
        await load(diceEffectSelectionFixture);
        await page.click('#prepare');
        await page.locator('.HandFixedActions button').first().click();
        const confirm = page.locator('.PaletteEffectConfirm');
        await confirm.waitFor();
        assert(await confirm.isDisabled());
        await sizes(confirm, 'dice-disabled');
        await page.locator('.DiceResult[data-die-id="D1"]').click();
        assert(await confirm.isEnabled());
        await sizes(confirm, 'dice-enabled');
        await confirm.evaluate(node => node.classList.add('state-selected'));
        assert.match(await confirm.evaluate(node => getComputedStyle(node).boxShadow), /62, 112, 102/);
        assert.equal(await confirm.evaluate(node => getComputedStyle(node).outlineStyle), 'solid');
        await page.keyboard.press('Tab');
        await confirm.focus();
        assert(await confirm.evaluate(node => node.matches(':focus-visible')));
        assert.match(await confirm.evaluate(node => getComputedStyle(node).boxShadow), /38, 107, 120/);
        await inspect(confirm, 'dice-focus');
        await confirm.evaluate(node => node.classList.remove('state-selected'));
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        assert.equal(await confirm.evaluate(node => getComputedStyle(node).animationName), 'ButtonAttentionPulse');
        assert.equal(await confirm.evaluate(node => getComputedStyle(node).animationDuration), '1.6s');
        assert.deepEqual(await confirm.evaluate(node => node.getAnimations()[0].effect.getKeyframes().map(frame => frame.scale)), ['1', '1.1', '1']);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await confirm.click();
        await page.waitForFunction(() => !review.session.game.task);
        assert.equal(await confirm.count(), 0);

        for (const detail of [false, true]) {
            await load(handStepReviewFixture);
            await page.click('#prepare');
            await page.locator('.HandFixedActions button').first().click();
            const apply = page.locator('.HandFixedActions [data-hand-step]:enabled').first();
            await sizes(apply, detail ? 'apply-before-detail' : 'apply');
            let action = apply;
            if (detail) {
                const id = await apply.getAttribute('data-hand-step');
                await page.locator(`[data-scene-card="${id}"]`).click();
                action = page.locator('.GameCardDetail .GameCardActions button').first();
                await inspect(action, 'apply-detail');
            }
            await action.click();
            await page.waitForFunction(() => !reviewPresentation.cards.busy && !review.session.game.task);
            assert.equal(await page.locator('[data-hand-step]').count(), 0);
        }

        for (const type of ['gainStockCards', 'exchangeCards']) {
            await load(diceEffectSelectionFixture);
            await page.evaluate(type => {
                const game = review.session.game;
                game.step(game.state.hand[0]).playEffects = [{ type, count: 1 }];
            }, type);
            await page.locator('.HandFixedActions button').first().click();
            if (type === 'exchangeCards') {
                const giveBack = page.locator('[data-hand-return]:enabled').first();
                await sizes(giveBack, 'return');
                await giveBack.click();
            }
            const acquire = page.locator('[data-stock-acquire]:enabled').first();
            await sizes(acquire, type);
            await acquire.click();
            await page.waitForFunction(() => !reviewPresentation.cards.busy && !review.session.game.task);
            assert.equal(await page.locator('[data-stock-acquire]').count(), 0);
        }

        await load(diceEffectSelectionFixture);
        await page.evaluate(() => { review.session.dispatch(game => { game.state.dice.forEach(die => { die.used = true; }); game.state.rerolls = 0; }); reviewRefresh.click(); });
        const end = page.locator('[data-game-end-day]');
        await sizes(end, 'end-day');
        await page.evaluate(() => { review.session.dispatch(game => { game.state.rerolls = 1; game.state.dice[0].used = false; }); reviewRefresh.click(); });
        assert.equal(await end.evaluate(node => node.classList.contains('state-attention')), false);
        assert.notEqual(await end.evaluate(node => getComputedStyle(node).outlineStyle), 'solid');
        assert.deepEqual(errors, []);
        console.log('PASS: static attention, motion switching, disabled/focus, acquisition/return/apply/detail/dice/end-day, clearing, A/B/narrow');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
