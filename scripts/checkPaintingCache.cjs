const { chromium, webkit } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = process.env.MYPALETTE_ACCEPTANCE_EVIDENCE || 'tmp_painting_cache';
const baseline = process.env.MYPALETTE_CACHE_BASELINE === '1';
const engine = process.env.MYPALETTE_BROWSER_ENGINE || 'chromium';
if (baseline) {
    const read = path => execFileSync('git', ['show', '6c91552:' + path], { encoding: 'utf8' });
    fs.writeFileSync('tmp_painting_cache_beforePreview.js', read('src/game/easel/paintingPreview.js'));
    fs.writeFileSync('src/game/easel/tmp_cache_before_createPaintingCanvas.js', read('src/game/easel/createPaintingCanvas.js'));
    fs.writeFileSync('src/game/tmp_cache_before_playCanvasEffects.js', read('src/game/playCanvasEffects.js')
        .replace("'./easel/createPaintingCanvas.js'", "'./easel/tmp_cache_before_createPaintingCanvas.js'"));
    fs.writeFileSync('src/game/tmp_cache_before_playPresentation.js', read('src/game/playPresentation.js')
        .replace("'./playCanvasEffects.js'", "'./tmp_cache_before_playCanvasEffects.js'"));
}
(async () => {
    const browser = await (engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ channel: 'msedge', headless: true }));
    try {
        const page = await browser.newPage();
        await page.goto(new URL('dev.html', base).href);
        const url = new URL('assets/paintings/A01-2.png', base).href;
        const current = Buffer.from(await (await fetch(url)).arrayBuffer());
        assert.deepEqual([current.readUInt32BE(16), current.readUInt32BE(20)], [1536, 1024]);
        const old = execFileSync('git', ['show', '83ef383:public/assets/paintings/A01-2.png'], { maxBuffer: 8 * 1024 * 1024 });
        const requests = [], responses = [];
        let cdp;
        if (engine === 'webkit') {
            page.on('request', request => { if (request.url().includes('A01-2.png')) requests.push(request.url()); });
            await page.route(url, route => route.fulfill({ contentType: 'image/png', headers: { 'Cache-Control': 'max-age=600' }, body: old }));
        } else {
        cdp = await page.context().newCDPSession(page);
        await cdp.send('Network.enable');
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
        cdp.on('Network.requestWillBeSent', event => { if (event.request.url.includes('A01-2.png')) requests.push(event.request.url); });
        cdp.on('Network.responseReceived', event => { if (event.response.url.includes('A01-2.png')) responses.push({ url: event.response.url, fromDiskCache: event.response.fromDiskCache }); });
        cdp.on('Fetch.requestPaused', async event => {
            await cdp.send('Fetch.fulfillRequest', { requestId: event.requestId, responseCode: 200,
                responseHeaders: [{ name: 'Content-Type', value: 'image/png' }, { name: 'Cache-Control', value: 'max-age=600' },
                    { name: 'Date', value: new Date().toUTCString() }], body: old.toString('base64') });
        });
        await cdp.send('Fetch.enable', { patterns: [{ urlPattern: url, resourceType: 'Image', requestStage: 'Request' }] });
        }
        const prime = await page.evaluate(async url => {
            const image = new Image(); image.src = url; await image.decode(); window.oldPaintingImage = image;
            return [image.naturalWidth, image.naturalHeight];
        }, url);
        assert.deepEqual(prime, [1920, 1280]);
        if (cdp) await cdp.send('Fetch.disable'); else await page.unroute(url);
        const requestCountBefore = requests.length;
        const result = await page.evaluate(async ({ url, previewModule, canvasModule, playModule }) => {
            const second = new Image(); second.src = url; await second.decode();
            const { paintingPreview } = await import(previewModule);
            const before = await paintingPreview('A01', 2), after = await paintingPreview('A01', 3);
            const { createPaintingCanvas } = await import(canvasModule);
            const resource = performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname.endsWith('/three.js'));
            const THREE = await import(resource.name), renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
            renderer.setSize(300, 200); renderer.setPixelRatio(1);
            const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#ffffff', '#ffffff', 2));
            const camera = new THREE.OrthographicCamera(-.7, .7, .7 * 2 / 3, -.7 * 2 / 3, .01, 10);
            camera.position.z = 2; camera.lookAt(0, 0, 0);
            const capture = object => {
                scene.add(object); renderer.render(scene, camera);
                const gl = renderer.getContext(), data = new Uint8Array(300 * 200 * 4);
                gl.readPixels(0, 0, 300, 200, gl.RGBA, gl.UNSIGNED_BYTE, data);
                const png = renderer.domElement.toDataURL(); object.removeFromParent(); return { data, png };
            };
            const painting = createPaintingCanvas(before); capture(painting.object);
            const initialTexture = painting.object.children[0].material[4].map;
            painting.setImage(after); const actual = capture(painting.object);
            const textureReused = painting.object.children[0].material[4].map === initialTexture;
            const reference = createPaintingCanvas(after), expected = capture(reference.object);
            const mismatch = actual.data.reduce((sum, value, index) => sum + Number(value !== expected.data[index]), 0);
            painting.dispose(); reference.dispose(); renderer.dispose();
            // Also run the actual play presentation's repaint, including its working Canvas.
            const { createLayoutScreen } = await import('./src/ui/screenLayout/createLayoutScreen.js');
            const { createPlayPresentation } = await import(playModule);
            await Promise.all(['theme', 'layout', 'textures', 'states'].map(name => import('./src/ui/' + name + '.css')));
            await import('./src/ui/screenLayout/layout.css');
            document.body.className = 'theme-atelier texture-layout';
            document.body.innerHTML = '<main class="LayoutScreen"><button id="cache-panel"></button></main>';
            const screen = createLayoutScreen(document.querySelector('main'), document.querySelector('button'));
            const area = screen.areas.get('play'), play = createPlayPresentation(area, area.canvas, () => screen.render());
            play.bindScene({ opacity() {} });
            const section = document.createElement('section');
            section.innerHTML = '<div class="GameCardAreaContent"><div class="GameCardSlot"><div class="GameCardActions"></div></div></div>';
            play.present(section, { field: [{ id: 'A01', step: 2 }] }); play.begin(); play.finish(); play.update();
            const originalAdd = THREE.Object3D.prototype.add;
            let canvasObject;
            THREE.Object3D.prototype.add = function (...objects) {
                if (this.name === 'painting-canvas') canvasObject = this;
                for (const object of objects) if (object.name === 'painting-canvas') canvasObject = object;
                return originalAdd.apply(this, objects);
            };
            let repaintMismatch;
            try {
                const signal = new AbortController().signal;
                await play.fadeOut('A01', before, signal); await play.repaint('A01', before, after, signal, 40);
                const surface = document.querySelector('.PlayPaintingSurface');
                if (!canvasObject) throw new Error('painting Canvas was not observed');
                const capturePlay = () => {
                    play.update(); const canvas = document.createElement('canvas'); canvas.width = surface.width; canvas.height = surface.height;
                    const context = canvas.getContext('2d'); context.drawImage(surface, 0, 0);
                    return context.getImageData(0, 0, canvas.width, canvas.height).data;
                };
                const face = canvasObject.children[0].material[4], texture = face.map, pixels = capturePlay();
                const freshTexture = new THREE.Texture(after); freshTexture.colorSpace = THREE.SRGBColorSpace; freshTexture.needsUpdate = true;
                face.map = freshTexture; const referencePixels = capturePlay(); face.map = texture; freshTexture.dispose();
                repaintMismatch = pixels.reduce((sum, value, index) => sum + Number(value !== referencePixels[index]), 0);
            } finally { play.dispose(); THREE.Object3D.prototype.add = originalAdd; }
            return { cached: [second.naturalWidth, second.naturalHeight],
                preview: { before: [before.width, before.height], after: [after.width, after.height] }, mismatch,
                repaintMismatch, textureReused, actual: actual.png, expected: expected.png };
        }, { url, previewModule: baseline ? './tmp_painting_cache_beforePreview.js' : './src/game/easel/paintingPreview.js',
            canvasModule: baseline ? './src/game/easel/tmp_cache_before_createPaintingCanvas.js' : './src/game/easel/createPaintingCanvas.js',
            playModule: baseline ? './src/game/tmp_cache_before_playPresentation.js' : './src/game/playPresentation.js' });
        fs.mkdirSync(directory, { recursive: true });
        for (const kind of ['actual', 'expected']) {
            fs.writeFileSync(`${directory}/${kind}.png`, Buffer.from(result[kind].split(',')[1], 'base64')); delete result[kind];
        }
        fs.writeFileSync(`${directory}/result.json`, JSON.stringify({ engine, browser: browser.version(), baseline, prime, serverSize: [current.readUInt32BE(16), current.readUInt32BE(20)],
            requestCountBefore, requests, responses, result }, null, 2) + '\n');
        console.log(JSON.stringify({ engine, baseline, prime, result, requests, responses }));
        assert.deepEqual(result.cached, [1920, 1280], 'the same old image is still retained during the verification');
        assert.equal(result.repaintMismatch, 0, 'the actual repaint path must fill the canvas despite the retained old image');
        assert.equal(result.mismatch, 0, 'a retained old image must not shrink the completed painting after server assets are updated');
        assert.deepEqual(result.preview, { before: [1536, 1024], after: [1536, 1024] }, 'composition has fixed dimensions despite old source pixels');
        assert.equal(result.textureReused, true, 'fixed-size composition does not need a replacement GPU texture');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
