import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/handPresentation.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('手札actionを固定層へ移し、sceneの待機・所属変更を反映して解放する', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { createHandPresentation } = await import('/MyPalette/src/game/handPresentation.js');
                const root = document.createElement('main'); root.className = 'LayoutContent';
                root.innerHTML = '<canvas></canvas><div class="fixed"><div class="LayoutAreaName"></div></div><div class="host"></div><section><div class="GameHandCards"><div class="GameCardSlot" data-card-id="A01"><div class="GameCardActions"><button>go</button></div></div></div></section>'; document.body.append(root);
                const area = { canvas: root.querySelector('canvas'), fixedLayer: root.querySelector('.fixed'), logicalWidth: 600, logicalHeight: 500,
                    layoutFrame: { rect: { x: 0, y: 0, width: 600, height: 500 }, drawRect: { x: 0, y: 0 }, logicalWidth: 600, logicalHeight: 500, scale: 1, fixedScale: 1 }, bottomRightOffset: { y: 40 } };
                const scene = { busy: false, display: { hand: [{ id: 'A01' }] }, model: new Map([['A01', { area: 'hand', pose: { matrix: new DOMMatrix().toFloat64Array(), z: 2 } }]]) };
                const presentation = createHandPresentation(area, root.querySelector('.host'), scene); presentation.present(root.querySelector('section'), { pending: null });
                const controls = root.querySelector('.HandFixedActions'), moved = controls.querySelector('[data-card-id="A01"]');
                const position = Number.isFinite(parseFloat(moved.style.left)) && Number.isFinite(parseFloat(moved.style.top));
                scene.busy = true; presentation.follow(); const locked = controls.inert;
                scene.display.hand = []; presentation.follow(); const removed = controls.children.length === 0;
                presentation.dispose(); return { position, locked, removed, disposed: !root.querySelector('.HandFixedActions') && !root.querySelector('.HandSelectionNotice') };
            });
            assert.deepEqual(result, { position: true, locked: true, removed: true, disposed: true });
        });
    }
});
