import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        await t.test('quantity paints complete arrow outlines before foregrounds and keeps the numeric glyph last', async t => {
            const calls = [], ctx = {};
            const { drawQuantity } = await loadOrchestrator(t, new URL('../../../src/icons/quantity.js', import.meta.url), {
                './glyphs.js': { drawGlyphText: (...args) => calls.push(args) },
            });
            drawQuantity(ctx, { value: '12', arrows: ['→', '←'] });
            assert.deepEqual(calls.map(call => [call[1], call[2], call[3], call[7]]), [
                ['→', 50, 33, 'outline'], ['←', 50, 47, 'outline'],
                ['→', 50, 33, undefined], ['←', 50, 47, undefined], ['12', 50, 75, undefined],
            ]);
            calls.length = 0; drawQuantity(ctx, { value: '1' }); assert.equal(calls.length, 1); assert.equal(calls[0][3], 50);
        });
    },
});
