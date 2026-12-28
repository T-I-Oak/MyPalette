import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { stockTiming } = await import('../../../src/game/stockMotion.js');
        await t.test('stock timeline exposes immutable positive millisecond durations', () => {
            assert.deepEqual(stockTiming, { stagger: 120, lift: 180, flip: 360, settle: 180, slide: 260, lower: 180, deal: 300, dealStagger: 90 });
            assert.ok(Object.isFrozen(stockTiming)); assert.ok(Object.values(stockTiming).every(Number.isFinite));
        });
    },
});
