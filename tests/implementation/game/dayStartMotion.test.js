import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/dayStartMotion.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installDom } = await import('../../helpers/dom.js');
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        for (const reduced of [false, true]) for (const abort of [false, true])
            await t.test('日付更新・移動・元DOMへの復帰 ' + reduced + '/' + abort, async t => {
                const { root, document } = installDom(t), calls = [], controller = new AbortController();
                globalThis.matchMedia = () => ({ matches: reduced }); root.className = 'LayoutContent';
                const day = document.createElement('div'), canvas = document.createElement('canvas');
                day.offsetWidth = 40; day.offsetHeight = 20; root.append(day, canvas);
                const { createDayStartMotion } = await loadOrchestrator(t, source, {
                    '../ui/areaTransition/MoveObject.js': { MoveObject: class { constructor(id) { this.id = id; } } },
                    './playAnimation.js': { animateProgress: async (duration, draw) => {
                        calls.push(duration); draw(0); draw(1); if (abort) controller.abort(); return !abort;
                    } },
                });
                let removed = 0, renders = 0;
                const run = createDayStartMotion({ surface: { renderMoving() { renders++; }, removeMoving() { removed++; } } },
                    { canvas, layoutFrame: { scale: 1 } }, day);
                await run(true, () => calls.push('change'), controller.signal);
                assert.equal(day.parentNode, root); assert.equal(day.dataset.dayStart, undefined); assert.equal(removed, 1);
                assert.equal(root.children.length, 2); assert.equal(renders > 0, !reduced);
                assert.deepEqual(calls, reduced ? ['change', 220] : abort ? [520] : [520, 'change', 480, 520]);
            });
    }
});
