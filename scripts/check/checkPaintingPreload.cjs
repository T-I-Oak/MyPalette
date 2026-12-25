const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = 'tmp_painting_preload';
fs.mkdirSync(directory, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const results = [];
    try {
        for (const [mode, step, width, height, reducedMotion] of [
            ['normal', 0, 1200, 800, 'no-preference'], ['normal', 2, 1200, 800, 'reduce'],
            ['partial', 2, 1200, 800, 'no-preference'],
            ['pending', 0, 390, 844, 'no-preference'], ['pending', 2, 844, 390, 'reduce'],
            ['decode', 0, 844, 390, 'reduce'], ['decode', 2, 390, 844, 'no-preference'],
            ['cancel', 2, 1200, 800, 'no-preference'],
        ]) {
            const page = await browser.newPage({ viewport: { width, height }, reducedMotion });
            const errors = []; page.on('pageerror', error => errors.push(error.message));
            await page.route('**/src/game/paintingPreload.js*', async route => {
                const response = await route.fetch(), source = await response.text();
                const body = source.replace('load(request.id, request.step,',
                    "(globalThis.managedPaintingLoads ??= []).push({id:request.id, step:request.step, time:performance.now()}); load(request.id, request.step,")
                    .replace('prepare(id, step, signal) {', 'prepare(id, step, signal) { globalThis.managedPrepareStart = performance.now();')
                    .replace('resolve({ status, images, release });', 'globalThis.managedPrepareWait = performance.now() - globalThis.managedPrepareStart; resolve({ status, images, release });');
                assert.notEqual(body, source); await route.fulfill({ response, body });
            });
            const imageMode = mode === 'cancel' ? 'pending' : mode;
            await page.goto(new URL(`tmp_painting_images_review.html?images=${imageMode}`, base).href);
            const idle = () => page.waitForFunction(() => window.review?.session.game.state.phase === 'play' &&
                !review.session.game.state.rollRequest && !reviewPresentation.cards.busy &&
                !document.querySelector('[data-card-scene-motion]'), null, { timeout: 90000 });
            await idle(); await page.locator('#painting-prepare').click();
            await page.evaluate(step => {
                const g = review.session.game; g.state.hand.find(c => c.id === 'A01').step = step;
                g.definitions.A01.steps[step].goals = [{ color: 'red', material: 'brush' }];
                g.definitions.A01.steps[step].achievementEffects = [];
                reviewPresentation.cards.adopt(g.state); reviewRefresh();
                window.preloadProbe = { paints: 0, moves: [], canvases: [] };
                const repaint = reviewPresentation.play.repaint.bind(reviewPresentation.play);
                reviewPresentation.play.repaint = async (...args) => {
                    preloadProbe.paints++; preloadProbe.canvases.push(args[1], args[2]); return repaint(...args);
                };
                const move = reviewPresentation.cards.move.bind(reviewPresentation.cards);
                reviewPresentation.cards.move = (...args) => {
                    preloadProbe.moves.push({ name: args[2], time: performance.now() }); return move(...args);
                };
            }, step);
            await page.locator('.HandFixedActions [data-card-id="A01"] button:enabled').click({ force: true });
            await idle();
            if (mode === 'normal') await page.waitForTimeout(500);
            await page.evaluate(() => {
                preloadProbe.beforeAchievement = (window.managedPaintingLoads ?? []).filter(r => r.id === 'A01').length;
            });
            const id = await page.evaluate(() => review.session.game.state.dice[0].id);
            await page.locator(`.PaletteViewport .DiceResult[data-die-id="${id}"]`).click({ force: true });
            await page.evaluate(() => { preloadProbe.started = performance.now(); });
            await page.getByRole('button', { name: '選択ダイスで達成', exact: true }).first().click({ force: true });
            if (mode === 'cancel') {
                await page.waitForFunction(() => review.session.game.state.achievement?.id === 'A01');
                await page.evaluate(() => {
                    window.oldGame = review.session.game; review.dispose(); reviewPresentation.dispose();
                });
                await page.waitForTimeout(650);
                assert.equal(await page.evaluate(() => oldGame.state.shipped.some(c => c.id === 'A01')), false);
                assert.deepEqual(errors, []);
                await page.reload(); await idle();
                assert.equal(await page.evaluate(() => review.session.game.state.shipped.length), 0);
                results.push({ mode, canceledBeforeCommit: true, restarted: true });
                fs.writeFileSync(`${directory}/report.json`, JSON.stringify(results, null, 2));
                console.log('PASS cancel: pending achievement disposal and restart'); await page.close(); continue;
            }
            await idle();
            const result = await page.evaluate(({ mode, step }) => {
                const s = review.session.game.state, probe = preloadProbe;
                return { paints: probe.paints, count: s[step === 2 ? 'shipped' : 'discard'].filter(c => c.id === 'A01' && c.step === step + 1).length,
                    achievement: s.achievement, released: probe.canvases.every(c => c.width === 0 && c.height === 0),
                    wait: (probe.moves.find(m => m.name.startsWith('achievement-'))?.time ?? performance.now()) - probe.started,
                    managedBefore: probe.beforeAchievement,
                    managedAfter: (window.managedPaintingLoads ?? []).filter(r => r.id === 'A01').length,
                    prepareWait: window.managedPrepareWait,
                    field: s.field.some(c => c.id === 'A01'), mode, step };
            }, { mode, step });
            assert.equal(result.count, 1); assert.ok(!result.achievement); assert.equal(result.field, false);
            assert.equal(result.paints, reducedMotion !== 'reduce' ? 1 : 0); assert.equal(result.released, true);
            if (mode === 'normal' && reducedMotion !== 'reduce') {
                assert.equal(result.managedBefore, 2); assert.equal(result.managedAfter, 2);
                assert.ok(result.prepareWait < 50, JSON.stringify(result));
            }
            assert.deepEqual(errors, []);
            await page.screenshot({ path: `${directory}/${mode}-${step}-${width}.png` });
            results.push({ ...result, width, height, reducedMotion });
            fs.writeFileSync(`${directory}/report.json`, JSON.stringify(results, null, 2));
            console.log(`PASS ${mode} Step${step} ${width}x${height} ${reducedMotion}`);
            await page.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
