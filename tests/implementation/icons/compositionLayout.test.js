import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, { async changed(t) {

    const { compositionLayout } = await import('../../../src/icons/compositionLayout.js');
    await t.test('輪郭の原点・役割別の高さ・輪郭間隔を使って同じ中心線へ並べる', () => {
        const main = { role: 'main' }, sub = { role: 'sub' }, plain = {}, nodes = [main, sub, plain], visited = [];
        const bounds = new Map([[main, [10, 20, 50, 100]], [sub, [-5, 0, 15, 40]], [plain, [0, 10, 20, 30]]]);
        const layout = compositionLayout(nodes, node => { visited.push(node); return bounds.get(node); });
        assert.deepEqual(visited, nodes); assert.equal(layout.width, 104);
        assert.deepEqual(layout.slots.map(s => [s.left, s.right, s.height]), [[0, 40, 80], [48, 76, 56], [84, 104, 20]]);
        assert.deepEqual(layout.slots.map(s => [s.x, s.y]), [[-10, -10], [55, 22], [84, 30]]);
        assert.ok(layout.slots.every((s, i) => s.node === nodes[i]));
    });
} });
