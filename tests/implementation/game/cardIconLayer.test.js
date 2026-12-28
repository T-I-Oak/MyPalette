import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/cardIconLayer.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('Canvas座標とDPRを描画へ渡し、同一寸法の再描画を避けて監視を解放する', async t => {
            const { installCanvas } = await import('../../helpers/canvas.js'); const { root, document, observations } = installCanvas(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js'); const paints = [];
            const { cardIconPlans, mountCardIconLayer, drawCardIconLayer, releaseCardIconLayers } = await loadOrchestrator(t, source,
                { '../icons/render.js': { drawIconPlan: (...args) => paints.push(args) } });
            const panel = document.createElement('div'), block = document.createElement('div'), frame = document.createElement('span');
            panel.className = 'PaintingPanel'; panel.clientWidth = 200; panel.clientHeight = 100;
            block.className = 'PaintingBlock'; frame.className = 'PaintingIconFrame';
            Object.assign(block, { offsetLeft: 2, offsetTop: 3, clientLeft: 1, clientTop: 1, clientWidth: 80, clientHeight: 60 });
            Object.assign(frame, { offsetParent: block, offsetLeft: 4, offsetTop: 5 }); block.append(frame); panel.append(block); root.append(panel);
            const plan = { nodes: [] }; cardIconPlans.set(frame, plan); mountCardIconLayer(panel, 1);
            assert.equal(observations[0].targets.size, 3); assert.equal(paints.length, 1);
            assert.deepEqual(paints[0].slice(1), [plan, 7, 9, 16, 16]);
            const canvas = panel.querySelector('canvas'); assert.deepEqual([canvas.width, canvas.height], [200, 100]);
            drawCardIconLayer(panel, 1); assert.equal(paints.length, 1);
            drawCardIconLayer(panel, 2); assert.equal(paints.length, 2); assert.deepEqual([canvas.width, canvas.height], [400, 200]);
            releaseCardIconLayers(root); assert.equal(observations[0].targets.size, 0); assert.equal(canvas.parentNode, null);
            observations[0].callback([{ target: frame }]); assert.equal(paints.length, 2);
        });
    }
});
