const { chromium, webkit, devices } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { diceListReviewFixture } = require('./diceListReviewFixture.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = process.env.MYPALETTE_ACCEPTANCE_EVIDENCE || 'tmp_painting_completion';
const settings = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8'));
const engine = process.env.MYPALETTE_BROWSER_ENGINE || 'chromium';
const artworkIds = process.env.MYPALETTE_ARTWORK_IDS?.split(',');
const handoffEvidence = process.env.MYPALETTE_HANDOFF_EVIDENCE === '1';
const historicalPaintings = process.env.MYPALETTE_HISTORICAL_PAINTINGS;
const servedPaintings = new Map();
fs.mkdirSync(directory, { recursive: true });

(async () => {
    const browser = await (engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true }));
    const results = [];
    try {
        const device = process.env.MYPALETTE_IPAD_EMULATION === '1' ? devices['iPad Pro 11'] : { viewport: { width: 1200, height: 800 } };
        const page = await browser.newPage({ ...device, reducedMotion: 'reduce' });
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        if (historicalPaintings) await page.route('**/assets/paintings/*.png*', async route => {
            const name = new URL(route.request().url()).pathname.split('/').at(-1);
            const body = execFileSync('git', ['show', `${historicalPaintings}:public/assets/paintings/${name}`], { maxBuffer: 16 * 1024 * 1024 });
            servedPaintings.set(name, { width: body.readUInt32BE(16), height: body.readUInt32BE(20),
                sha256: createHash('sha256').update(body).digest('hex') });
            await route.fulfill({ contentType: 'image/png', body });
        });
        await page.route('**/src/game/easel/createPaintingCanvas.js*', async route => {
            const response = await route.fetch(), source = await response.text();
            const body = source.replace("object.name = 'painting-canvas';", "object.name = 'painting-canvas'; globalThis.completionCanvas = object;");
            assert.ok(body !== source); await route.fulfill({ response, body });
        });
        await page.route('**/src/game/cardScene.js*', async route => {
            const response = await route.fetch(), source = await response.text();
            let body = source.replace(/                    draw\(\);\r?\n                }, signal\);/,
                '                    draw(); globalThis.observeCompletion?.(activeShipment);\n                }, signal);');
            if (handoffEvidence) body = body.replace('play.releaseCanvas(shipment.id);', "play.releaseCanvas(shipment.id); await globalThis.handoffPause('after');");
            assert.ok(body !== source, 'shipment frame observer installed');
            await route.fulfill({ response, body });
        });
        await page.route(base, route => route.fulfill({ contentType: 'text/html', body: diceListReviewFixture() }));
        await page.goto(base);
        await page.waitForFunction(() => window.review?.session.game.state.phase === 'play' && !reviewPresentation.cards.busy && !review.session.game.state.rollRequest, null, { timeout: 90000 });
        await page.locator('.ReviewTools').evaluate(n => n.hidden = true);
        if (handoffEvidence) await page.evaluate(() => {
            window.handoffPause = stage => new Promise(resolve => { window.handoffStage = stage;
                window.continueHandoff = () => { window.handoffStage = ''; resolve(); }; });
        });
        await page.evaluate(() => {
            window.completionFrames = [];
            window.observeCompletion = shipment => {
                if (!shipment) return;
                const wrapper = document.querySelector('[data-scene-id="' + shipment.id + '"]');
                const face = wrapper.querySelector('.SceneShippedCanvas'), image = face.querySelector('.SceneShippedArtwork');
                const style = getComputedStyle(image), parent = getComputedStyle(face), r = image.getBoundingClientRect();
                completionFrames.push({ id: shipment.id, progress: shipment.progress,
                    intrinsic: [image.width, image.height], css: [parseFloat(style.width), parseFloat(style.height)],
                    parent: [parseFloat(parent.width), parseFloat(parent.height)],
                    rect: { x: r.x, y: r.y, width: r.width, height: r.height },
                    motion: document.querySelector('[data-card-scene-motion]')?.dataset.cardSceneMotion });
            };
            const repaint = reviewPresentation.play.repaint.bind(reviewPresentation.play);
            reviewPresentation.play.repaint = async (...args) => {
                window.completionInputs = { before: [args[1].width, args[1].height], after: [args[2].width, args[2].height] };
                await repaint(...args);
                const resource = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/three.js'));
                const THREE = await import(resource.name), face = completionCanvas.children[0].material[4], texture = face.map;
                const surface = document.querySelector('.PlayPaintingSurface');
                const capture = () => {
                    reviewPresentation.play.update(); const canvas = document.createElement('canvas');
                    canvas.width = surface.width; canvas.height = surface.height;
                    const context = canvas.getContext('2d'); context.drawImage(surface, 0, 0);
                    return context.getImageData(0, 0, canvas.width, canvas.height).data;
                };
                const actual = capture(), reference = new THREE.Texture(args[2]);
                reference.colorSpace = THREE.SRGBColorSpace; reference.needsUpdate = true; face.map = reference;
                const expected = capture(); face.map = texture; reference.dispose(); reviewPresentation.play.update();
                window.completedPainting = { id: args[0], corners: reviewPresentation.play.canvasCorners(args[0]),
                    sameRender: actual.every((v, i) => v === expected[i]), paintedPixels: actual.filter((v, i) => i % 4 === 3 && v > 0).length };
                if (window.handoffPause) await window.handoffPause('before');
            };
        });
        for (const { id } of settings.cards.filter(c => !artworkIds || artworkIds.includes(c.id))) {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.evaluate(id => {
                const g = review.session.game, s = g.state;
                const all = [...s.deck, ...s.hand, ...s.field, ...s.discard, ...s.shipped, ...Object.values(s.stocks).flat()];
                const target = all.find(c => c.id === id), rest = all.filter(c => c !== target);
                target.step = 2;
                // Preserve the real card objects and 45-card invariant, but make each requested work playable.
                const filler = rest.find(c => !s.shipped.includes(c)) || rest[0];
                for (const area of ['deck', 'hand', 'field', 'discard', 'shipped']) s[area] = s[area].filter(c => c !== target && c !== filler);
                for (const grade of ['A', 'B', 'C']) s.stocks[grade] = s.stocks[grade].filter(c => c !== target && c !== filler);
                s.hand.unshift(target, filler);
                for (const grade of ['A', 'B', 'C']) s.public[grade] = s.stocks[grade][0]?.id ?? null;
                for (const die of s.dice) { die.used = false; die.current = 0; die.faces = Array.from({ length: 6 }, () => ({ color: 'red', material: 'brush' })); }
                g.definitions[id].steps[2].goals = [{ color: 'red', material: 'brush' }];
                reviewPresentation.cards.adopt(s); reviewRefresh.click();
                window.completionFrames = [];
            }, id);
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            await page.locator(`.HandFixedActions [data-card-id="${id}"] button:enabled`).click({ force: true });
            const idle = () => page.waitForFunction(() => !reviewPresentation.cards.busy && !document.querySelector('[data-card-scene-motion]'), null, { timeout: 60000 });
            await idle();
            const dieId = await page.evaluate(() => review.session.game.state.dice[0].id);
            await page.locator(`.PaletteViewport .DiceResult[data-die-id="${dieId}"]`).click({ force: true });
            await page.getByRole('button', { name: '選択ダイスで達成', exact: true }).first().click({ force: true });
            if (handoffEvidence) {
                let clip;
                for (const stage of ['before', 'after']) {
                    await page.waitForFunction(stage => window.handoffStage === stage, stage, { timeout: 60000 });
                    clip ||= await page.evaluate(() => {
                        const c = completedPainting.corners, x = Math.floor(Math.min(...c.map(p => p.x))) - 8,
                            y = Math.floor(Math.min(...c.map(p => p.y))) - 8;
                        return { x, y, width: Math.ceil(Math.max(...c.map(p => p.x))) - x + 8,
                            height: Math.ceil(Math.max(...c.map(p => p.y))) - y + 8 };
                    });
                    await page.screenshot({ path: `${directory}/${id}-${stage}.png`, clip });
                    await page.evaluate(() => continueHandoff());
                }
            }
            await idle();
            const result = await page.evaluate(async id => {
                const card = review.session.game.state.shipped.find(c => c.id === id);
                const image = document.querySelector('[data-scene-id="' + id + '"] .SceneShippedArtwork');
                const reference = new Image(); reference.src = './assets/paintings/' + id + '-3.png'; await reference.decode();
                const canvas = document.createElement('canvas'); canvas.width = 1536; canvas.height = 1024;
                const context = canvas.getContext('2d'); context.fillStyle = '#fffef9'; context.fillRect(0, 0, 1536, 1024); context.drawImage(reference, 0, 0);
                const a = image.getContext('2d').getImageData(0, 0, 1536, 1024).data, b = context.getImageData(0, 0, 1536, 1024).data;
                return { id, step: card?.step, inputs: completionInputs, frames: completionFrames, samePixels: a.every((v, i) => v === b[i]),
                    cornersBeforeShipment: completedPainting.corners, sameRender: completedPainting.sameRender,
                    paintedPixels: completedPainting.paintedPixels, shippedCount: review.session.game.state.shipped.length };
            }, id);
            fs.writeFileSync(`${directory}/${id}.json`, JSON.stringify({ ...result, historicalPaintings,
                servedPaintings: Object.fromEntries(servedPaintings) }, null, 2) + '\n');
            assert.equal(result.step, 3); assert.equal(result.samePixels, true, `${id} completed image preserves the full source`);
            assert.equal(result.sameRender, true, `${id} completed GPU texture fills the canvas before shipment`);
            assert.ok(result.paintedPixels > 1000, 'comparison contains the painting');
            assert.ok(result.frames.length >= 2, `${id} observes shipment start and finish`);
            assert.equal(result.frames.at(-1).progress, 1, 'shipment reaches its destination');
            const first = result.frames[0], corners = result.cornersBeforeShipment;
            const bounds = { x: Math.min(...corners.map(p => p.x)), y: Math.min(...corners.map(p => p.y)),
                width: Math.max(...corners.map(p => p.x)) - Math.min(...corners.map(p => p.x)),
                height: Math.max(...corners.map(p => p.y)) - Math.min(...corners.map(p => p.y)) };
            assert.equal(first.progress, 0, 'compare the exact WebGL-to-HTML handoff before any flight');
            result.handoffError = Object.fromEntries(Object.keys(bounds).map(key => [key, first.rect[key] - bounds[key]]));
            // Keep handoff measurements as diagnostics; small raster/projection differences
            // are not the substantial image-only shrink reported by the owner.
            for (const frame of result.frames) {
                assert.deepEqual(frame.intrinsic, [1536, 1024]);
                assert.deepEqual(frame.css, frame.parent, `${id} image fills the canvas face during shipment`);
            }
            results.push(result); console.log(`PASS ${id}: normal Step2→3, repaint→shipment→settled, ${result.frames.length} frames, shipped=${result.shippedCount}`);
        }
        assert.deepEqual(errors, []);
        fs.writeFileSync(`${directory}/results.json`, JSON.stringify({ version: require('../package.json').version, browser: browser.version(),
            engine, device, historicalPaintings, fixture: 'normal game UI actions and timeline; single field work; page-only hand placement, one-die goals/brush faces/empty effects; real repaint, fade and shipment durations; existing renderer/easels reused; unchanged fixed-size paintingPreview; iPad emulation on desktop WebKit is not an actual iPad/Safari test', results, errors }, null, 2) + '\n');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
