import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        const { installDom } = await import('../../helpers/dom.js');
        await t.test('credit flights delegate targets and impacts, and release every moving object on completion or failure', async t => {
            const { document } = installDom(t); let fail = false;
            const { animateCreditLoss } = await loadOrchestrator(t, new URL('../../../src/game/creditLossMotion.js', import.meta.url), {
                './playAnimation.js': { animateProgress: async (_duration, draw, signal) => {
                    if (signal.aborted) return false; draw(0); if (fail) throw Error('animation failure'); draw(1); return true;
                } },
            });
            const removed = [], impact = [], started = [], rendered = [];
            const screen = { surface: { renderMoving: object => rendered.push(object.id), removeMoving: object => removed.push(object.id) } };
            const palette = { captureMaterial: id => ({ element: document.createElement('span'), start: () => started.push(id), read: () => ({ x: 0, y: 0, size: 20 }) }) };
            const info = { creditTarget: () => ({ x: 100, y: 50, width: 10, height: 10 }), impactCredit: slot => impact.push(slot) };
            const signal = new AbortController().signal;
            await animateCreditLoss(screen, palette, info, ['a', 'b', 'c'], 2, signal);
            assert.deepEqual(started, ['a', 'b', 'c']); assert.deepEqual(impact, [0, 1, 1]);
            assert.equal(removed.length, 6); assert.ok(rendered.includes('credit-fragments:a'));
            fail = true; const before = removed.length;
            await assert.rejects(animateCreditLoss(screen, palette, info, ['failed'], 1, signal), /animation failure/);
            assert.deepEqual(removed.slice(before), ['credit-flight:failed']);
        });
    },
});
