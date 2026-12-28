import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { deckTiming } = await import('../../../src/game/deckMotion.js');
        const { stockTiming } = await import('../../../src/game/stockMotion.js');
        await t.test('deck motion composes stock lift/flip/stagger into one dealing interval', () => {
            assert.equal(deckTiming.lift, stockTiming.lift); assert.equal(deckTiming.flip, stockTiming.flip);
            assert.equal(deckTiming.interval, stockTiming.lift + stockTiming.flip + stockTiming.stagger);
            assert.equal(deckTiming.flight, 420); assert.ok(Object.isFrozen(deckTiming));
        });
    },
});
