const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = process.env.MYPALETTE_ACCEPTANCE_EVIDENCE || 'tmp_painting_sizes';
const settings = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8'));
fs.mkdirSync(directory, { recursive: true });

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const results = [];
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.route('**/src/game/easel/createPaintingCanvas.js*', async route => {
            const response = await route.fetch(), source = await response.text();
            const body = source.replace("object.name = 'painting-canvas';", "object.name = 'painting-canvas'; globalThis.observedPainting = { object, placement }; ");
            assert.notEqual(body, source); await route.fulfill({ response, body });
        });
        // Shorten only the card opacity fade; repaint uses its real per-frame path.
        await page.route('**/src/game/playAnimation.js*', async route => {
            const response = await route.fetch(), source = await response.text();
            await route.fulfill({ response, body: source.replace('fade: 900', 'fade: 0') });
        });
        await page.route(base, route => route.fulfill({ contentType: 'text/html', body: `
            <body class="theme-atelier texture-layout"><main class="LayoutScreen"><button id="toggle"></button></main>
            <script type="module">
            import {createLayoutScreen} from './src/ui/screenLayout/createLayoutScreen.js';
            import {createPlayPresentation} from './src/game/playPresentation.js';
            import {paintingPreview} from './src/game/easel/paintingPreview.js';
            import './src/ui/theme.css';import './src/ui/layout.css';import './src/ui/textures.css';
            import './src/ui/states.css';import './src/ui/screenLayout/layout.css';
            const root=document.querySelector('main');
            const screen=createLayoutScreen(root,document.querySelector('button'));
            const area=screen.areas.get('play');
            const play=createPlayPresentation(area,area.canvas,()=>screen.render());
            play.bindScene({opacity(){}});
            window.probe={screen,play,paintingPreview};
            </script>` }));
        await page.goto(base); await page.waitForFunction(() => window.probe);
        for (const card of settings.cards) {
            const rows = await page.evaluate(async id => {
                const { play, paintingPreview } = probe, signal = new AbortController().signal;
                const section = document.createElement('section');
                section.innerHTML = '<div class="GameCardAreaContent"><div class="GameCardSlot"><div class="GameCardActions"></div></div></div>';
                play.present(section, { field: [{ id, step: 0 }] }); play.begin(); play.finish(); play.update();
                const images = await Promise.all([0, 1, 2, 3].map(step => paintingPreview(id, step)));
                const rows = [];
                const check = (expected, stage, step) => {
                    const mesh = observedPainting.object.children[0], texture = mesh.material[4].map;
                    const image = texture.image, actual = image.getContext('2d').getImageData(0, 0, image.width, image.height).data;
                    const reference = expected.getContext('2d').getImageData(0, 0, expected.width, expected.height).data;
                    const surface = document.querySelector('.PlayPaintingSurface');
                    const capture = () => {
                        const canvas = document.createElement('canvas'); canvas.width = surface.width; canvas.height = surface.height;
                        play.update(); canvas.getContext('2d').drawImage(surface, 0, 0); return canvas;
                    };
                    const rendered = capture();
                    const previous = texture.image; texture.image = expected; texture.needsUpdate = true;
                    const renderedReference = capture();
                    texture.image = previous; texture.needsUpdate = true; play.update();
                    const renderedPixels = rendered.getContext('2d').getImageData(0, 0, rendered.width, rendered.height).data;
                    const referencePixels = renderedReference.getContext('2d').getImageData(0, 0, rendered.width, rendered.height).data;
                    return { stage, step, source: [expected.width, expected.height], image: [image.width, image.height],
                        samePixels: actual.length === reference.length && actual.every((v, i) => v === reference[i]),
                        geometry: [mesh.geometry.parameters.width, mesh.geometry.parameters.height],
                        corners: play.canvasCorners(id), repeat: texture.repeat.toArray(), offset: texture.offset.toArray(),
                        sameRender: renderedPixels.every((v, i) => v === referencePixels[i]),
                        paintedPixels: renderedPixels.filter((v, i) => i % 4 === 3 && v > 0).length,
                        screenshot: stage === 'after' ? rendered.toDataURL('image/png') : null };
                };
                for (const step of [0, 1, 2]) {
                    await play.fadeOut(id, images[step], signal);
                    rows.push(check(images[step], 'before', step));
                    await play.repaint(id, images[step], images[step + 1], signal, 40);
                    rows.push(check(images[step + 1], 'after', step));
                    play.releaseCanvas(id);
                }
                return rows;
            }, card.id);
            for (const row of rows) {
                assert.deepEqual(row.source, [1536, 1024]); assert.deepEqual(row.image, row.source);
                assert.equal(row.samePixels, true, `${card.id}/${row.step}/${row.stage}: image fills the texture`);
                assert.equal(row.sameRender, true, `${card.id}/${row.step}/${row.stage}: WebGL matches full-size reference`);
                assert.ok(row.paintedPixels > 1000, 'render comparison contains the visible easel and canvas');
                assert.deepEqual(row.repeat, [1, 1]); assert.deepEqual(row.offset, [0, 0]);
                assert.ok(Math.abs(row.geometry[0] - 1.3) < 1e-8 && Math.abs(row.geometry[1] - 1.3 * 2 / 3) < 1e-8);
            }
            for (const row of rows) {
                if (row.screenshot) fs.writeFileSync(`${directory}/${card.id}-${row.step + 1}.png`, Buffer.from(row.screenshot.split(',')[1], 'base64'));
                delete row.screenshot;
            }
            for (let i = 0; i < rows.length; i += 2) assert.deepEqual(rows[i].corners, rows[i + 1].corners);
            results.push({ id: card.id, rows }); console.log(`PASS ${card.id}: 0→1, 1→2, 2→3 source/texture/pixels/geometry/projection`);
        }
        assert.deepEqual(errors, []);
        fs.writeFileSync(`${directory}/results.json`, JSON.stringify({ version: require('../../package.json').version, browser: browser.version(),
            fixture: 'production play presentation, easel, paintingPreview, fadeOut/repaint; isolated single work, opacity binding stub, fade duration0, repaint40ms; 45 saved artworks; A 1200x800', results, errors }, null, 2) + '\n');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
