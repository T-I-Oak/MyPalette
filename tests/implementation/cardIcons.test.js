import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/cardIcons.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('共有アイコンはplanを渡し、個別アイコンは寸法変更時だけ再描画して監視を解除する', async t => {
            const { installCanvas } = await import('../helpers/canvas.js'); const { root, document, observations } = installCanvas(t);
            const { loadOrchestrator } = await import('../helpers/loadOrchestrator.js'); const released = [], plans = new WeakMap(), renders = [];
            const { createCardIcon, releasePaintingIcons } = await loadOrchestrator(t, source, {
                './icons/render.js': { effectIconCanvas() {}, goalIconCanvas() {}, iconAspect: () => 2 },
                './iconPopovers.js': { createIconPopovers: () => ({ bind() {}, refresh() {}, clearHover() {}, outside() {}, release: node => released.push(node) }) },
                './game/cardIconLayer.js': { cardIconPlans: plans, releaseCardIconLayers: node => released.push(node) },
            });
            const plan = { nodes: [] }, render = (value, height) => { renders.push([value, height]); const c = document.createElement('canvas'); c.height = height; return c; };
            const shared = createCardIcon('shared', 'Shared', render, null, plan, false, true); root.append(shared);
            assert.equal(plans.get(shared.firstElementChild), plan); assert.equal(renders.length, 0);
            const individual = createCardIcon('one', 'One', render, null, plan, false), frame = individual.firstElementChild; root.append(individual);
            assert.equal(individual.getAttribute('aria-label'), 'One'); assert.equal(frame.style.aspectRatio, '2');
            const observer = observations[0]; observer.callback([{ target: frame, contentRect: { height: 12 } }]);
            observer.callback([{ target: frame, contentRect: { height: 12 } }]); assert.deepEqual(renders, [['one', 16]]);
            observer.callback([{ target: frame, contentRect: { height: 9000 } }]); assert.deepEqual(renders.at(-1), ['one', 2048]);
            assert.equal(frame.firstElementChild.getAttribute('aria-hidden'), 'true');
            releasePaintingIcons(root); assert.deepEqual(released, [root, root]); assert.equal(observer.targets.size, 0);
        });
    }
});
