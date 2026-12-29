import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['public/assets'],
    async always(t) {
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        const { installDom } = await import('../../helpers/dom.js');
        await t.test('flyer work connects image stages, palette achievement and returning targets, then clears ownership once', async t => {
            const { document } = installDom(t), captured = [], removed = [], calls = [];
            const previous = Object.getOwnPropertyDescriptor(globalThis, 'Image');
            globalThis.Image = function () { const node = document.createElement('img'); node.decode = async () => {}; return node; };
            t.after(() => { if (previous) Object.defineProperty(globalThis, 'Image', previous); else delete globalThis.Image; });
            const { createFlyerMotion } = await loadOrchestrator(t, new URL('../../../src/game/flyerMotion.js', import.meta.url), {
                './playAnimation.js': { animateProgress: async (_duration, draw, signal) => { if (signal.aborted) return false; draw(0); draw(1); return true; } },
                './achievementMaterials.js': { flyMaterials: async (_screen, _palette, options) => { calls.push(options.diceIds); options.onOrbit(1); } },
            });
            const rect = () => ({ x: 0, y: 0, width: 300, height: 200 });
            const screen = { areas: new Map([['play', { canvas: { getBoundingClientRect: rect } }]]),
                surface: { renderMoving: object => captured.push(object), removeMoving: object => removed.push(object) } };
            let released = 0, targetDisposed = 0;
            const info = { holdFlyer: () => rect, releaseFlyer: () => released++, flyerTarget: () => ({ read: rect, dispose: () => targetDisposed++ }) };
            const motion = createFlyerMotion(screen, { beginAchievement: ids => calls.push(ids) }, info), signal = new AbortController().signal;
            await motion.work({}, { step: 0, dieId: 'die' }, signal);
            assert.equal(captured.at(-1).element.dataset.flyerStage, 'partial'); assert.deepEqual(calls, [['die'], ['die']]);
            await motion.returnToInfo({}, { step: 1 }, signal); assert.equal(targetDisposed, 1);
            motion.clear(); motion.clear(); assert.equal(released, 1); assert.equal(removed.length, 1);
        });
    },
});
