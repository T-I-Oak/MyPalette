import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        await t.test('replacement disposes the old canvas before creating and mounting the new one', async t => {
            const calls = [], image = {}, painting = {};
            const { mountEffectCanvas } = await loadOrchestrator(t, new URL('../../../src/game/playCanvasEffects.js', import.meta.url), {
                './easel/createPaintingCanvas.js': { createPaintingCanvas(value) { assert.equal(value, image); calls.push('create'); return painting; } },
            });
            const entry = { painting: { dispose: () => calls.push('dispose') }, easel: { mountCanvas: value => { calls.push('mount'); assert.equal(value, painting); } } };
            mountEffectCanvas(entry, image); assert.deepEqual(calls, ['dispose', 'create', 'mount']); assert.equal(entry.painting, painting);
        });
    },
});
