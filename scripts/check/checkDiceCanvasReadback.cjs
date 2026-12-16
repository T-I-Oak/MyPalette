const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2];
const baseline = process.argv[3];
const capture = process.argv[4] === '--capture';
if (!base || !baseline) throw Error('Usage: node scripts/check/checkDiceCanvasReadback.cjs <devURL> <baseline.json> [--capture]');

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage();
        const messages = [], errors = [];
        page.on('console', message => messages.push({ type: message.type(), text: message.text() }));
        page.on('pageerror', error => errors.push(error.message));
        await page.route(base, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
        await page.goto(base);
        const result = await page.evaluate(async ({ base, capture }) => {
            const { MATERIALS, COLORS, SPECIAL_FACES } = await import(`${base}src/effectCatalog.js`);
            const { loadResultGraphics } = await import(`${base}src/dice/resultGraphics.js`);
            const { faceCanvas, specialIconCanvas } = await import(`${base}src/dice/icons.js`);
            const contexts = [], created = [];
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (type, options) {
                const first = !created.includes(this);
                const ctx = original.call(this, type, options);
                if (type === '2d' && first) {
                    created.push(this);
                    contexts.push({ options: options ?? null, attributes: ctx.getContextAttributes() });
                }
                return ctx;
            };
            const graphics = await loadResultGraphics();
            const faces = MATERIALS.flatMap(material => COLORS.map(color => ({ material, color })))
                .concat(SPECIAL_FACES.map(special => ({ special })));
            const samples = [], resultContexts = [];
            for (const face of faces) {
                const index = created.length, key = JSON.stringify(face), url = graphics.get(face);
                if (created.length <= index) throw Error(`Missing result canvas: ${key}`);
                const after = created.length;
                resultContexts.push(contexts[index]);
                if (graphics.get(face) !== url || created.length !== after) throw Error(`Cache miss: ${key}`);
                const canvas = created[index], size = Math.max(canvas.width, canvas.height);
                let bits = '', opaque = 0;
                const pixels = original.call(canvas, '2d').getImageData(0, 0, canvas.width, canvas.height).data;
                // Independently map the entire square hit area, including letterboxed margins.
                for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
                    const px = Math.floor(x + .5 - (size - canvas.width) / 2);
                    const py = Math.floor(y + .5 - (size - canvas.height) / 2);
                    const expected = px >= 0 && py >= 0 && px < canvas.width && py < canvas.height &&
                        pixels[(py * canvas.width + px) * 4 + 3] > 0;
                    const actual = graphics.contains(key, (x + .5) / size, (y + .5) / size);
                    if (actual !== expected) throw Error(`Hit mismatch: ${key} ${x},${y}`);
                    bits += actual ? '1' : '0';
                    opaque += actual ? 1 : 0;
                }
                if (!opaque || opaque === size * size) throw Error(`Missing opaque/transparent coverage: ${key}`);
                for (const [x, y] of [[-1, .5], [2, .5], [.5, -1], [.5, 2]]) {
                    if (graphics.contains(key, x, y)) throw Error(`Outside hit: ${key}`);
                }
                samples.push({ face, width: canvas.width, height: canvas.height, url, hits: bits, opaque });
            }
            graphics.dispose();
            const count = created.length;
            for (const sample of samples) {
                const index = created.length;
                if (graphics.get(sample.face) !== sample.url) throw Error('Regenerated image changed');
                if (created.length <= index) throw Error('Dispose did not regenerate a face');
                resultContexts.push(contexts[index]);
            }
            if (created.length !== count + faces.length) throw Error('Dispose did not regenerate all faces');
            if (!capture && resultContexts.some(entry => entry.attributes.willReadFrequently !== true || entry.options?.willReadFrequently !== true)) {
                throw Error('Readback canvas was not initialized with willReadFrequently');
            }
            // Shared drawing callers keep their original context attributes and dimensions.
            const shared = [faceCanvas({ material: 'brush', color: 'red' }),
                faceCanvas({ special: 'draw1' }, 'temporary', 64), specialIconCanvas('draw1', 32)];
            if (shared.map(c => c.width).join() !== '256,64,32') throw Error('Shared canvas size changed');
            if (shared.some(canvas => original.call(canvas, '2d').getContextAttributes().willReadFrequently)) throw Error('Readback option leaked to shared callers');
            graphics.dispose();
            HTMLCanvasElement.prototype.getContext = original;
            return { samples, contexts: resultContexts };
        }, { base, capture });
        assert.deepEqual(errors, []);
        const output = path.resolve('tmp_dice_canvas_readback');
        fs.mkdirSync(output, { recursive: true });
        fs.writeFileSync(path.join(output, capture ? 'baseline-console.json' : 'console.json'), JSON.stringify(messages, null, 2));
        if (capture) {
            fs.writeFileSync(baseline, JSON.stringify({ browser: browser.version(), ...result }));
            for (const [index, sample] of result.samples.entries()) fs.writeFileSync(path.join(output, `baseline-${index}.png`), Buffer.from(sample.url.split(',')[1], 'base64'));
        } else {
            const before = JSON.parse(fs.readFileSync(baseline, 'utf8'));
            assert.equal(browser.version(), before.browser, 'Browser must match baseline');
            const differences = await page.evaluate(async ({ before, after }) => {
                const decode = async url => {
                    const image = new Image(); image.src = url; await image.decode();
                    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0);
                    return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                };
                const differences = [];
                for (let i = 0; i < before.length; i++) {
                    const a = before[i], b = after[i];
                    if (a.width !== b.width || a.height !== b.height) throw Error(`Dimensions changed: ${JSON.stringify(a.face)}`);
                    let hitChanges = 0;
                    for (let p = 0; p < Math.max(a.hits.length, b.hits.length); p++) if (a.hits[p] !== b.hits[p]) hitChanges++;
                    const oldPixels = await decode(a.url), newPixels = await decode(b.url);
                    let channels = 0, alpha = 0, max = 0;
                    const histogram = {};
                    for (let p = 0; p < oldPixels.length; p++) {
                        const delta = Math.abs(oldPixels[p] - newPixels[p]);
                        if (delta) { channels++; max = Math.max(max, delta); histogram[delta] = (histogram[delta] || 0) + 1; if (p % 4 === 3) alpha++; }
                    }
                    differences.push({ face: a.face, channels, alpha, max, histogram, hitChanges });
                }
                return differences;
            }, { before: before.samples, after: result.samples });
            fs.writeFileSync(path.join(output, 'pixel-differences.json'), JSON.stringify(differences, null, 2));
            fs.writeFileSync(path.join(output, 'current.json'), JSON.stringify(result));
            fs.writeFileSync(path.join(output, 'comparison.json'), JSON.stringify({ browser: browser.version(),
                faces: result.samples.length, contexts: result.contexts, cacheAndDispose: true,
                matchesRenderedAlpha: true, errors,
                warnings: messages.filter(message => /willReadFrequently|multiple readback/i.test(message.text)),
                exactPixels: differences.every(diff => diff.channels === 0),
                exactHitMasks: differences.every(diff => diff.hitChanges === 0) }, null, 2));
            assert.deepEqual(messages.filter(message => /willReadFrequently|multiple readback/i.test(message.text)), []);
            assert.equal(differences.filter(diff => diff.channels).length, 0, 'Decoded pixel differences; inspect tmp_dice_canvas_readback/pixel-differences.json');
            assert.equal(differences.filter(diff => diff.hitChanges).length, 0, 'Hit mask differences; inspect tmp_dice_canvas_readback/pixel-differences.json');
            fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify({ browser: browser.version(), faces: result.samples.length,
                exactImagesAndHitMasks: true, cacheAndDispose: true, contexts: result.contexts, errors }, null, 2));
        }
        console.log(`${capture ? 'Captured baseline' : 'PASS: exact images, all hit pixels, initial contexts, cache/dispose and no readback warnings'}: ${result.samples.length} faces, Chromium ${browser.version()}`);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
