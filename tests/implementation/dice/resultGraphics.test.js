import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/dice/resultGraphics.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/dice'],

    async always(t) {
        const { installCanvas } = await import('../../helpers/canvas.js');
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        for (const fail of [false, true]) await t.test('素材取得、面ごとのcache、dispose、取得失敗の伝播 ' + fail, async t => {
            const { canvases, document } = installCanvas(t), urls = [], oldImage = globalThis.Image;
            const createElement = document.createElement;
            document.createElement = tag => {
                const node = createElement(tag);
                if (tag === 'canvas') node.getContext('2d').getImageData = (x, y, width, height) => ({ width, height,
                    data: new Uint8ClampedArray(Array.from({ length: width * height }, () => [128, 128, 128, 255]).flat()) });
                return node;
            };
            t.after(() => { globalThis.Image = oldImage; });
            globalThis.Image = class {
                naturalWidth = 2; naturalHeight = 2;
                set src(value) { this.fixtureUrl = value; urls.push(value); queueMicrotask(() => fail ? this.onerror() : this.onload()); }
            };
            const { loadResultGraphicsResult, loadResultGraphics } = await loadOrchestrator(t, source);
            const result = await loadResultGraphicsResult(); assert.equal(urls.length, 6);
            assert.ok(urls.every(url => url.startsWith('/MyPalette/assets/dice/')));
            if (fail) { assert.equal(result.ok, false); await assert.rejects(loadResultGraphics(), /画材画像/); return; }
            assert.equal(result.ok, true); const graphics = result.graphics, face = { color: 'red', material: 'brush' };
            const first = graphics.get(face), count = canvases.length;
            const calls = canvases[0].getContext('2d').calls;
            assert.deepEqual(calls.map(call => call[0]), ['drawImage', 'putImageData', 'drawImage']);
            assert.match(calls[0][1].fixtureUrl, /brush_grayscale\.png$/);
            assert.match(calls[2][1].fixtureUrl, /brush_fixed\.png$/);
            const tinted = [...calls[1][1].data.slice(0, 4)];
            const { colorizeGrayscale } = await import('../../../src/dice/colorizeGrayscale.js');
            const { INKS } = await import('../../../src/dice/icons.js');
            const expected = new Uint8ClampedArray([128, 128, 128, 255]); colorizeGrayscale(expected, INKS.red);
            assert.deepEqual(tinted, [...expected]); assert.notDeepEqual(tinted, [128, 128, 128, 255]);
            assert.equal(graphics.contains(JSON.stringify(face), .5, .5), true);
            assert.equal(graphics.contains(JSON.stringify(face), -1, .5), false);
            assert.equal(graphics.get({ ...face }), first); assert.equal(canvases.length, count);
            graphics.get({ ...face, color: 'blue' }); assert.equal(canvases.length, count + 1);
            graphics.dispose(); graphics.get(face); assert.equal(canvases.length, count + 2);
            const special = { special: 'fame1' }, specialUrl = graphics.get(special);
            assert.equal(canvases.length, count + 3); assert.equal(graphics.get(special), specialUrl);
            assert.equal(graphics.contains(JSON.stringify(special), .5, .5), true);
            assert.ok(canvases.at(-1).getContext('2d').calls.some(call => call[0] === 'stroke'));
        });
    }
});
