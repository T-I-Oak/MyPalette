import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

const source = new URL("../../../../src/game/easel/paintingPreview.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installCanvas } = await import('../../../helpers/canvas.js');
        const { loadOrchestrator, deferred } = await import('../../../helpers/loadOrchestrator.js');
        await t.test('必要な画像層とsignalを渡し、合成順と一時Canvas解放を維持する', async t => {
            const { canvases } = installCanvas(t), calls = [];
            const images = new Map([1, 2, 3].map(step => [step, { width: 1536, height: 1024, step }]));
            const { paintingPreview } = await loadOrchestrator(t, source, {
                '../paintingImages.js': { loadPainting: async (id, step, options) => { calls.push({ id, step, options }); return { image: images.get(step) }; } },
            });
            const options = { signal: new AbortController().signal };
            for (const [step, required] of [[0, [1]], [1, [1, 2]], [2, [2, 3]], [3, [3]]]) {
                calls.length = 0;
                const offset = canvases.length, canvas = await paintingPreview('A01', step, options);
                assert.deepEqual(calls.map(c => c.step), required);
                assert.ok(calls.every(c => c.id === 'A01' && c.options === options));
                assert.deepEqual([canvas.width, canvas.height], [1536, 1024]);
                const draws = canvas.getContext('2d').calls.filter(c => c[0] === 'drawImage');
                assert.equal(draws.length, required.length);
                if (step > 0) assert.equal(draws[0][1], images.get(step));
                if (step < 3) {
                    const overlay = canvases[offset + 1];
                    assert.equal(overlay.getContext('2d').globalCompositeOperation, 'destination-in');
                    assert.equal(overlay.getContext('2d').calls.find(c => c[0] === 'drawImage')[1], images.get(step + 1));
                    assert.deepEqual([overlay.width, overlay.height], [0, 0]);
                }
            }
        });
        await t.test('取得中の中断では合成を始めない', async t => {
            const { canvases } = installCanvas(t), loading = deferred(), controller = new AbortController();
            const { paintingPreview } = await loadOrchestrator(t, source, { '../paintingImages.js': { loadPainting: () => loading.promise } });
            const ready = paintingPreview('A01', 1, { signal: controller.signal });
            controller.abort(); loading.resolve({ status: 'aborted' });
            assert.equal(await ready, null); assert.equal(canvases.length, 0);
        });
    }
});
