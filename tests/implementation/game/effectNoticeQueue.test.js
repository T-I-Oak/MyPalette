import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {

        const { createEffectNoticeQueue } = await import("../../../src/game/effectNoticeQueue.js");

        const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url)));

        await t.test('new notices immediately retire the previous toast and stale timers cannot hide the replacement', () => {
            const shown = [], hidden = [], timers = new Map(); let sequence = 0;
            const queue = createEffectNoticeQueue({ show: event => shown.push(event.id), hide: event => hidden.push(event.id),
                schedule(callback, ms) { assert.equal(ms, 3000); timers.set(++sequence, callback); return sequence; },
                cancel: id => timers.delete(id) });
            queue.enqueue([{ id: 1 }]); const stale = timers.get(1);
            queue.enqueue([{ id: 2 }]);
            assert.deepEqual(shown, [1, 2]); assert.deepEqual(hidden, [1]); assert.equal(timers.size, 1);
            stale(); assert.deepEqual(hidden, [1]);
            queue.dispose(); queue.dispose();
            assert.deepEqual(hidden, [1, 2]); assert.equal(timers.size, 0); assert.equal(queue.busy, false);
            queue.enqueue([{ id: 3 }]); assert.deepEqual(shown, [1, 2]);
        });

        await t.test('a batch retains event order and animation pauses only new displays', () => {
            const shown = [], hidden = [], timers = new Map(); let sequence = 0;
            const queue = createEffectNoticeQueue({ show: event => shown.push(event.id), hide: event => hidden.push(event.id),
                schedule(callback) { timers.set(++sequence, callback); return sequence; }, cancel: id => timers.delete(id) });
            queue.pause(true); queue.enqueue([{ id: 1 }, { id: 2 }]);
            assert.deepEqual(shown, []);
            queue.pause(false); assert.deepEqual(shown, [1]);
            queue.pause(true); queue.enqueue([{ id: 3 }]);
            const callback = timers.get(1); timers.delete(1); callback();
            assert.deepEqual(hidden, [1]); assert.deepEqual(shown, [1]);
            queue.pause(false); assert.deepEqual(shown, [1, 2]);
            const next = timers.get(2); timers.delete(2); next();
            assert.deepEqual(shown, [1, 2, 3]); queue.dispose();
        });
    },
});
