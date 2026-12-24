const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_hand_step';
fs.mkdirSync(output, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const layoutFailures = [];
    try {
        for (const reducedMotion of (process.env.MYPALETTE_STEP_MOTION ? [process.env.MYPALETTE_STEP_MOTION] : ['reduce', 'no-preference'])) {
            const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion });
            const errors = []; page.on('pageerror', e => { errors.push(e.message); console.error('pageerror:', e.message); });
            async function ready() {
                await page.waitForFunction(() => window.reviewScene && review.session.game.state.phase === 'play' &&
                    !review.session.game.task && document.querySelector('.HandFixedActions button:enabled'), null, { timeout: 90000 });
            }
            async function prepare(step, timing = 'play', mode = 'normal') {
                console.log('prepare', reducedMotion, step, timing, mode);
                await page.goto(base + 'tmp_hand_step_review.html'); await ready();
                assert.equal(await page.locator('#version').textContent(), 'v' + require('../../package.json').version);
                await page.selectOption('#step', String(step)); await page.selectOption('#timing', timing); await page.selectOption('#case', mode);
                await page.click('#prepare');
                if (mode === 'empty') return;
                await page.locator('.HandFixedActions button').first().click();
                await page.waitForFunction(() => !reviewPresentation.cards.busy);
                if (timing === 'reward') {
                    await page.locator('.DiceResult[data-die-id="D1"]').click();
                    await page.getByRole('button', { name: '選択ダイスで達成', exact: true }).click();
                }
                await page.waitForFunction(() => !reviewPresentation.cards.busy && !review.session.game.state.rollRequest, null, { timeout: 90000 });
                assert.equal(await page.locator('dialog').count(), 0);
            }
            async function apply(step, detail = false) {
                const button = page.locator('.HandFixedActions [data-hand-step]:enabled').first();
                const id = await button.getAttribute('data-hand-step');
                assert(await page.locator('[data-game-end-day]').isDisabled());
                if (detail) {
                    await page.locator(`[data-scene-card="${id}"]`).click();
                    if (step === 1) await page.locator('.GameCardDetail').getByRole('tab', { name: 'Step 2', exact: true }).click();
                    const detailButton = page.locator('.GameCardDetail .GameCardActions button').first();
                    const box = await detailButton.boundingBox();
                    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
                } else {
                    // The existing attention pulse continuously scales the button.
                    const box = await button.boundingBox();
                    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
                }
                await page.waitForFunction(() => !reviewPresentation.cards.busy && !review.session.game.state.rollRequest, null, { timeout: 90000 });
                assert.equal(await page.evaluate(id => review.session.game.state.hand.find(c => c.id === id).step, id), step);
                const face = page.locator(`[data-scene-card="${id}"]`);
                assert.equal(await face.getAttribute('data-selected-step'), String(step));
                assert.equal(await face.locator('[aria-current="step"]').textContent(), `Step ${step}`);
                const layers = await face.locator('.PaintingArtwork img').evaluateAll(nodes => nodes.map(n => ({
                    src: n.getAttribute('src').split('/').pop(), masked: n.classList.contains('state-masked'),
                })));
                assert.deepEqual(layers, [ ...(step ? [{ src: `${id}-${step}.png`, masked: false }] : []),
                    { src: `${id}-${step + 1}.png`, masked: true } ]);
                const achievable = await page.evaluate(id => {
                    const game = review.session.game, card = game.state.hand.find(card => card.id === id);
                    const goal = game.step(card).goals[0];
                    return game.state.dice.some(die => {
                        const face = die.faces[die.current];
                        return !die.used && face && !face.special && (!goal.color || face.color === goal.color) &&
                            (!goal.material || face.material === goal.material);
                    });
                }, id);
                assert.equal(await face.evaluate(node => node.classList.contains('state-achievable')), achievable);
                return id;
            }
            for (const timing of ['play', 'reward']) for (const step of [0, 1, 2]) {
                await prepare(step, timing); await apply(step, step === 1);
                assert.equal(await page.evaluate(() => review.session.game.state.pending), null);
            }
            for (const mode of ['same', 'chain', 'one', 'empty', 'roll']) {
                await prepare(2, 'play', mode);
                if (mode !== 'empty') await apply(2);
                if (mode === 'same' || mode === 'chain') await apply(mode === 'same' ? 2 : 0, true);
                assert.equal(await page.evaluate(() => review.session.game.state.pending), null);
            }
            await prepare(2, 'play', 'many');
            for (const viewport of [{ width: 1200, height: 900 }, { width: 800, height: 1200 }, { width: 390, height: 844 }]) {
                await page.setViewportSize(viewport);
                {
                    await page.waitForTimeout(100);
                    const widths = await page.locator('.HandFixedActions [data-hand-step]').evaluateAll(nodes => nodes.map(n => ({
                        width: n.clientWidth, scroll: n.scrollWidth, text: n.textContent,
                        label: n.getAttribute('aria-label'),
                    })));
                    if (!widths.every(n => n.text === '適用' && n.scroll <= n.width + 1 && n.label)) {
                        layoutFailures.push({ reducedMotion, viewport, widths });
                    }
                    console.log(reducedMotion, viewport.width, 'auto', JSON.stringify(widths));
                    await page.screenshot({ path: `${output}/${reducedMotion}-${viewport.width}-auto.png` });
                }
            }
            await apply(2, true); assert.deepEqual(errors, []); await page.close();
        }
        fs.writeFileSync(`${output}/layout-failures.json`, JSON.stringify(layoutFailures, null, 2));
        console.log('hand step functional checks passed');
        assert.equal(layoutFailures.length, 0, 'Button text is clipped; see layout-failures.json');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
