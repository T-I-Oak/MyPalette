import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/resultCover.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('作品IDを完成画像へ結び、指定layoutを保持して描画監視を解除する', async t => {
            const { installCanvas } = await import('../../helpers/canvas.js'); const { observations } = installCanvas(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js'); const calls = [];
            const { createResultCover } = await loadOrchestrator(t, source, {
                './paintingImages.js': { bindPainting: (node, id, step) => calls.push([id, step]), releasePaintings: () => calls.push('release') },
                '../icons/laurel.js': { drawFameIcon: (ctx, fame) => calls.push(['fame', fame]) },
                '../cardNames.js': { cardName: id => id },
            });
            const layout = { bounds: { x: 0, y: 0, width: 200, height: 100 }, paintingSize: { width: 60, height: 40 }, paintings: [{ x: 100, y: 50, angle: 7 }] };
            const cover = createResultCover({ day: 3, fame: 5, shipped: [{ id: 'A01' }] }, layout);
            const gallery = cover.element.querySelector('.JournalPaintings'); gallery.clientWidth = 400; gallery.clientHeight = 200; cover.draw();
            assert.equal(cover.layout, layout); assert.deepEqual(calls.slice(0, 2), [['fame', 5], ['A01', 3]]);
            const image = gallery.children[0]; assert.equal(image.getAttribute('alt'), 'A01'); assert.equal(image.style.width, '115.19999999999999px');
            assert.equal(image.style.transform, 'translate(-50%, -50%) rotate(7deg)');
            cover.dispose(); assert.equal(observations[0].targets.size, 0); assert.equal(calls.at(-1), 'release');
            const empty = createResultCover({ day: 0, fame: 0, shipped: [] }); assert.equal(empty.layout, null); assert.ok(empty.element.classList.contains('state-empty'));
        });
    }
});
