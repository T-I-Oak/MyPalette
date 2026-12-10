const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { diceListReviewFixture } = require('../lib/diceListReviewFixture.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = process.env.MYPALETTE_ACCEPTANCE_EVIDENCE || 'tmp_acceptance_evidence';
fs.mkdirSync(directory, { recursive: true });

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce', hasTouch: true });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route(base, route => route.fulfill({ contentType: 'text/html', body: diceListReviewFixture() }));
        await page.goto(base);
        await page.waitForFunction(() => window.review?.session.game.state.phase === 'play' && !review.session.game.state.rollRequest, null, { timeout: 90000 });
        const version = await page.locator('#version').textContent();
        assert.equal(version, 'v' + require('../../package.json').version);
        await page.locator('.ReviewTools').evaluate(node => { node.style.display = 'none'; });
        await page.locator('.HandFixedActions button:enabled').first().click();
        await page.waitForFunction(() => !reviewPresentation.cards.busy && document.querySelector('[data-scene-area="field"] .PaintingCard'));
        await page.screenshot({ path: `${directory}/field-A.png` });
        const field = page.locator('[data-scene-area="field"] .PaintingCard').first();
        const before = await page.evaluate(() => JSON.stringify(review.session.game.state));
        await field.locator('.PaintingName').click();
        const detail = page.locator('.GameCardDetail');
        await detail.waitFor();
        assert.equal(await detail.locator('.PaintingTab[aria-current="step"]').textContent(), 'Step 0');
        await detail.getByRole('tab', { name: 'Step 2', exact: true }).click();
        assert.equal(await detail.locator('.PaintingTab[aria-current="step"]').textContent(), 'Step 0');
        assert.equal(await detail.locator('.PaintingTab[aria-selected="true"]').textContent(), 'Step 2');
        assert.equal(await detail.locator('.PaintingPanel.state-current').count(), 0);
        assert.equal(await page.evaluate(() => JSON.stringify(review.session.game.state)), before);
        await page.screenshot({ path: `${directory}/field-detail-A.png` });
        await detail.getByRole('button', { name: '閉じる', exact: true }).click();
        const shippedId = await page.evaluate(() => {
            const state = review.session.game.state;
            const card = state.hand.shift(); card.step = 3; state.shipped.push(card);
            state.fame = 17; state.credit = 4; state.flyers = 2; state.progress = 1;
            reviewRefresh(); return card.id;
        });
        await page.waitForFunction(() => !reviewPresentation.cards.busy);
        await page.evaluate(() => { reviewPresentation.cards.adopt(review.session.game.state); reviewPresentation.cards.update(); });
        assert.equal(await page.getByRole('img', { name: '名声 17', exact: true }).count(), 1);
        assert.equal(await page.getByRole('img', { name: '信用 4', exact: true }).count(), 1);
        // Requirement 01 §4-1: verify the normal screen, separately from engine values.
        assert.match(await page.locator('.InfoDay').textContent(), /Day\s*1/);
        await page.getByRole('img', { name: 'チラシ 完成済み 2枚、作成中 1枚、未作成 0枚', exact: true }).waitFor();
        await page.getByRole('img', { name: 'リロール権 1個', exact: true }).waitFor();
        const visibleCounts = await page.evaluate(() => {
            const s = review.session.game.state;
            return ['deck', 'discard'].map(id => ({ id, expected: s[id].length,
                actual: reviewScreen.areas.get(id).fixedLayer.querySelector('.LayoutAreaName').textContent }));
        });
        for (const count of visibleCounts) assert.equal(count.actual, `${count.id === 'deck' ? 'デッキ' : '捨て札'} ${count.expected}枚`);
        const stocks = await page.evaluate(() => Object.entries(review.session.game.state.stocks).map(([grade, cards]) => ({ grade, count: cards.length })));
        for (const stock of stocks) assert.equal(await page.locator(`[data-stock-grade="${stock.grade}"] h3`).textContent(), `グレード${stock.grade} ${stock.count}枚`);
        const publicCards = await page.evaluate(async moduleUrl => {
            const {cardName}=await import(moduleUrl);
            const g = review.session.game, s = g.state;
            return [...s.hand, ...Object.values(s.public).filter(Boolean).map(id => s.stocks[id[0]][0])]
                .map(card => ({ ...card, name: cardName(card.id) }));
        }, new URL('src/cardNames.js',base).href);
        for (const card of publicCards) {
            const node = page.locator(`[data-scene-card="${card.id}"]`);
            assert.equal(await node.locator('.PaintingTitle').textContent(), card.name);
            await node.locator('.PaintingName').click({ force: true }); await detail.waitFor();
            assert.equal(await detail.locator('.PaintingTitle').textContent(), card.name);
            assert.equal(await detail.locator('.PaintingTab[aria-current="step"]').textContent(), `Step ${card.step}`);
            for (const step of [0, 1, 2]) {
                await detail.getByRole('tab', { name: `Step ${step}`, exact: true }).click();
                assert.equal(await detail.locator('.PaintingPanel').getAttribute('aria-label'), `Step ${step}`);
                assert.equal(await detail.locator('.PaintingBlock').count(), 3);
            }
            await detail.getByRole('button', { name: '閉じる', exact: true }).click();
        }
        const inspectPrivateFaces = () => {
            const s = review.session.game.state;
            const hidden = [...s.deck, ...Object.values(s.stocks).flat().filter(card => s.public[card.id[0]] !== card.id)];
            return hidden.filter(card => {
                const node = document.querySelector(`[data-scene-card="${card.id}"]`), front = node.querySelector('.PaintingFront');
                return node.dataset.sceneBack !== 'true' || !node.parentElement.inert ||
                    front.getAttribute('aria-hidden') !== 'true' || getComputedStyle(front).visibility !== 'hidden';
            }).map(card => card.id);
        };
        const privateFaces = await page.evaluate(inspectPrivateFaces);
        assert.deepEqual(privateFaces, [], 'unrevealed deck/stock card information is not exposed');
        // Each broken boundary must be rejected by the same predicate used above.
        for (const boundary of ['face', 'back', 'inert', 'aria']) {
            const id = await page.evaluate(boundary => {
                const id = review.session.game.state.deck[0].id;
                const node = document.querySelector(`[data-scene-card="${id}"]`);
                const front = node.querySelector('.PaintingFront');
                if (boundary === 'face') front.style.visibility = 'visible';
                if (boundary === 'back') node.dataset.sceneBack = 'false';
                if (boundary === 'inert') node.parentElement.inert = false;
                if (boundary === 'aria') front.setAttribute('aria-hidden', 'false');
                return id;
            }, boundary);
            try {
                assert.ok((await page.evaluate(inspectPrivateFaces)).includes(id), `detect broken ${boundary} boundary`);
            } finally {
                await page.evaluate(({ id, boundary }) => {
                    const node = document.querySelector(`[data-scene-card="${id}"]`);
                    const front = node.querySelector('.PaintingFront');
                    if (boundary === 'face') front.style.removeProperty('visibility');
                    if (boundary === 'back') node.dataset.sceneBack = 'true';
                    if (boundary === 'inert') node.parentElement.inert = true;
                    if (boundary === 'aria') front.setAttribute('aria-hidden', 'true');
                }, { id, boundary });
            }
        }
        assert.deepEqual(await page.evaluate(inspectPrivateFaces), []);
        // Freeze real face poses on a page-only copy, avoiding frame timing races.
        const flippingFaces = await page.evaluate(async () => {
            const { applyCardFacePose } = await import('./src/game/cardFacePose.js');
            const node = document.querySelector('[data-scene-back="true"]').cloneNode(true);
            document.body.append(node);
            try {
                return [45, 135].map(angle => {
                    const back = applyCardFacePose(node, angle);
                    return { angle, back, flipping: node.classList.contains('state-flipping'),
                        faces: ['.PaintingFront', '.PaintingBack'].map(selector => {
                            const style = getComputedStyle(node.querySelector(selector));
                            return { visibility: style.visibility, backface: style.backfaceVisibility };
                        }) };
                });
            } finally { node.remove(); }
        });
        for (const pose of flippingFaces) {
            assert.equal(pose.flipping, true);
            assert.equal(pose.back, pose.angle > 90);
            assert.deepEqual(pose.faces, Array(2).fill({ visibility: 'visible', backface: 'hidden' }));
        }
        const shipped = page.locator(`[data-scene-card="${shippedId}"]`);
        assert.equal(await shipped.locator('.SceneShippedArtwork').getAttribute('src'), `/MyPalette/assets/paintings/${shippedId}-3.png`);
        await shipped.click(); await detail.waitFor();
        assert.equal(await detail.locator('.PaintingTab[aria-current="step"]').textContent(), 'Done');
        await page.screenshot({ path: `${directory}/shipped-detail-A.png` });
        await detail.getByRole('button', { name: '閉じる', exact: true }).click();
        await page.setViewportSize({ width: 390, height: 844 });
        await field.locator('.PaintingName').click(); await detail.waitFor();
        assert.equal(await detail.locator('.PaintingTab[aria-current="step"]').textContent(), 'Step 0');
        await page.screenshot({ path: `${directory}/field-detail-B.png` });
        await detail.getByRole('button', { name: '閉じる', exact: true }).click();
        const availability = await page.evaluate(async () => {
            const { matchingDice } = await import('./src/game/goals.js');
            const game = review.session.game;
            const original = structuredClone(game.state.dice[0]);
            const normal = Array.from({ length: 3 }, (_, index) => ({ ...structuredClone(original), id: `qa-match-${index}`, used: false, current: 0,
                faces: Array.from({ length: 6 }, (_, face) => ({ color: 'red', material: face === 0 ? 'brush' : 'pastel' })) }));
            const used = normal.map(die => ({ ...structuredClone(die), used: true }));
            const changed = normal.map(die => ({ ...structuredClone(die), current: 1 }));
            const rewritten = changed.map(die => { die = structuredClone(die); die.faces[1].material = 'brush'; return die; });
            const cases = [['initial', normal], ['consume-all', used], ['reuse-one', [normal[0], ...used.slice(1)]],
                ['reroll-current', changed], ['rewrite-current-face', rewritten], ['remove-all', []], ['add-die', [normal[0]]]];
            const results = [];
            for (const [name, dice] of cases) {
                review.session.dispatch(() => { game.state.dice = structuredClone(dice); }); reviewRefresh();
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                results.push({ name, cards: [...game.state.hand, ...game.state.field].map(card => ({ id: card.id,
                    expected: Boolean(matchingDice(game.step(card).goals, game.state.dice)),
                    actual: document.querySelector(`[data-scene-card="${card.id}"]`).classList.contains('state-achievable') })) });
            }
            return results;
        });
        for (const row of availability) for (const card of row.cards) assert.equal(card.actual, card.expected, `${row.name}/${card.id}`);
        while (await page.locator('.HandFixedActions button:enabled').count()) {
            await page.locator('.HandFixedActions button:enabled').first().click();
            await page.waitForFunction(() => !reviewPresentation.cards.busy);
        }
        const works = await page.evaluate(async moduleUrl => { const {cardName}=await import(moduleUrl); return review.session.game.state.field.map(card => ({ id: card.id, name: cardName(card.id) })); }, new URL('src/cardNames.js',base).href);
        assert(works.length >= 2);
        for (const viewport of [{ width: 1200, height: 900 }, { width: 390, height: 844 }]) {
            await page.setViewportSize(viewport);
            await page.screenshot({ path: `${directory}/multiple-works-${viewport.width}.png` });
            for (const work of works) {
                await page.locator(`[data-scene-card="${work.id}"] .PaintingName`).click();
                await detail.waitFor();
                assert.equal(await detail.locator('.PaintingTitle').textContent(), work.name);
                await detail.getByRole('button', { name: '閉じる', exact: true }).click();
            }
        }
        assert.deepEqual(errors, []);
        fs.writeFileSync(`${directory}/information-capture.json`, JSON.stringify({ version, browser: browser.version(), base,
            fixture: 'diceListReviewFixture: page-only empty effects/brush goals; one card played; hand card assigned step3/shipped; fame17/credit4/flyers2/progress1',
            viewports: ['1200x900 fixed1 reduce A', '390x844 fixed0.7 reduce B'], shippedId, visibleCounts, stocks, publicCards, privateFaces, flippingFaces, availability, works, errors }, null, 2) + '\n');
        console.log('PASS: field/current-vs-inspected steps/read-only state/shipped detail/finished art/fame/credit/A-B detail; availability after consume/reuse/current/face/remove/add');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
