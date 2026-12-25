const { chromium, webkit } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const engine = process.env.MYPALETTE_BROWSER_ENGINE || 'chromium';
const directory = process.env.MYPALETTE_ACCEPTANCE_EVIDENCE || 'tmp_painting_artwork';
const ids = process.env.MYPALETTE_ARTWORK_IDS?.split(',');
const definitions = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8')).cards.filter(c => !ids || ids.includes(c.id));
fs.mkdirSync(directory, { recursive: true });
(async () => {
    const browser = await (engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true }));
    const results = [];
    try {
        const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, deviceScaleFactor: 1 });
        if (process.env.MYPALETTE_ARTWORK_FAILURE) await page.route('**/assets/paintings/*.png', route =>
            process.env.MYPALETTE_ARTWORK_FAILURE === 'all' || route.request().url().endsWith('-3.png') ? route.abort() : route.continue());
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.goto(new URL('dev.html', base).href);
        await page.evaluate(async () => {
            const { Card } = await import('./src/game/Card.js');
            const { releasePaintingIcons } = await import('./src/cardIcons.js');
            const { paintingPreview } = await import('./src/game/easel/paintingPreview.js');
            const { paintingReady } = await import('./src/game/paintingImages.js');
            document.body.replaceChildren();
            window.artworkCheck = { Card, releasePaintingIcons, paintingPreview, paintingReady };
        });
        for (const definition of definitions) {
            for (const step of [0, 1, 2, 3]) {
                await page.evaluate(async ({ definition, step }) => {
                    const { Card, releasePaintingIcons } = artworkCheck;
                    const card = new Card(definition.id); card.setFace(definition, step, step, () => {});
                    const art = card.element.querySelector('.PaintingArtwork');
                    art.style.cssText += ';position:fixed;left:0;top:0;width:1536px;height:1024px;aspect-ratio:auto;border:0;margin:0';
                    document.body.replaceChildren(art); releasePaintingIcons(card.element);
                    await Promise.all([...art.querySelectorAll('img')].map(async image => {
                        await artworkCheck.paintingReady(image); await image.decode();
                    }));
                }, { definition, step });
                const screenshot = await page.locator('.PaintingArtwork').screenshot();
                const result = await page.evaluate(async ({ encoded, id, step }) => {
                    const screenshot = new Image(); screenshot.src = 'data:image/png;base64,' + encoded; await screenshot.decode();
                    const actual = document.createElement('canvas'); actual.width = 1536; actual.height = 1024;
                    const context = actual.getContext('2d'); context.drawImage(screenshot, 0, 0);
                    const preview = await artworkCheck.paintingPreview(id, step);
                    const a = context.getImageData(0, 0, 1536, 1024).data;
                    const b = preview.getContext('2d').getImageData(0, 0, 1536, 1024).data;
                    let max = 0, sum = 0, different = 0;
                    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); max = Math.max(max, d); sum += d; if (d > 2) different++; }
                    return { id, step, size: [preview.width, preview.height], max, mean: sum / a.length, overTwo: different / a.length };
                }, { encoded: screenshot.toString('base64'), id: definition.id, step });
                results.push(result);
                fs.writeFileSync(`${directory}/results.json`, JSON.stringify({ engine, browser: browser.version(), results }, null, 2) + '\n');
                if (ids || result.max > 2) fs.writeFileSync(`${directory}/${definition.id}-${step}-card.png`, screenshot);
                assert.deepEqual(result.size, [1536, 1024]);
                assert.ok(result.max <= 2, `${definition.id} Step${step}: card/preview difference ${JSON.stringify(result)}`);
            }
            console.log(`PASS ${definition.id}: card CSS raster and canvas composition match Steps0/1/2/3`);
        }
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
