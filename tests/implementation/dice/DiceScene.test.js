import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/dice/DiceScene.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/backgrounds/palette.png'],

    async always(t, context) {
        await t.test('単独ダイスを描画・選択し、group更新と所有GPU資源の破棄へ接続する', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { DiceScene } = await import('/MyPalette/src/dice/DiceScene.js');
                const { DiceGroup } = await import('/MyPalette/src/dice/DiceGroup.js');
                const { loadResultGraphics } = await import('/MyPalette/src/dice/resultGraphics.js');
                const host = document.createElement('div'); host.style.cssText = 'width:500px;height:300px;--ui-selected-border:#49310d'; document.body.append(host);
                const group = new DiceGroup({ random: () => .4 }), graphics = await loadResultGraphics();
                const die = group.add({ id: 'D1', faces: Array.from({ length: 6 }, () => ({ color: 'red', material: 'brush' })), position: { x: 0, y: 1, z: 0 } });
                die.begin(); die.settle(0); let disposed = 0; const dispose = graphics.dispose.bind(graphics); graphics.dispose = () => { disposed++; dispose(); };
                const scene = new DiceScene(host, group, graphics, () => {}); scene.frame(performance.now()); scene.setSelected(['D1']);
                const visual = scene.visuals.get('D1'), selected = visual.outline.visible;
                const dimensions = [scene.width, scene.height]; const point = scene.project(die.body.position);
                scene.dispose(); scene.dispose();
                return { selected, dimensions, projected: Number.isFinite(point.x) && Number.isFinite(point.y), disposed, groupDisposed: group.disposed, removed: host.children.length === 0 };
            });
            assert.deepEqual(result, { selected: true, dimensions: [500, 300], projected: true, disposed: 1, groupDisposed: true, removed: true });
        });
    }
});
