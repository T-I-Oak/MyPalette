import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/achievementMaterials.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installDom } = await import('../../helpers/dom.js');
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        for (const abort of [false, true]) await t.test('素材のcapture/render/removeと中断時の非消費 ' + abort, async t => {
            const { document } = installDom(t), controller = new AbortController(), calls = [], frames = [];
            const capture = { element: document.createElement('div'), start() { calls.push('start'); },
                consume() { calls.push('consume'); }, read: () => ({ x: 10, y: 20, size: 8, body: { x: 10, y: 20 } }) };
            const { flyMaterials } = await loadOrchestrator(t, source, {
                '../ui/areaTransition/MoveObject.js': { MoveObject: class { constructor(id) { this.id = id; } } },
                './playAnimation.js': { animateProgress: async (duration, draw) => {
                    if (!duration) return true;
                    for (const p of [0, .25, .75, 1]) draw(p);
                    if (abort) controller.abort(); return !abort;
                } },
            });
            const screen = { surface: { renderMoving(object, rect) { frames.push({ id: object.id, rect }); }, removeMoving(object) { calls.push('remove:' + object.id); } } };
            await flyMaterials(screen, { captureMaterial(id) { assert.equal(id, 'D1'); return capture; } }, {
                diceIds: ['D1'], corners: () => [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }],
            }, controller.signal);
            assert.ok(frames.length > 0); assert.ok(frames.every(f => f.id === 'achievement:D1' && Number.isFinite(f.rect.x)));
            assert.deepEqual(calls, abort ? ['start', 'remove:achievement:D1'] : ['start', 'consume', 'remove:achievement:D1']);
        });
    }
});
