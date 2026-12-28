import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

const source = new URL("../../../../src/game/easel/createPaintingCanvas.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('画像Textureの設定・差替え・所有するThree資源の破棄', async t => {
            const { installCanvas } = await import('../../../helpers/canvas.js'); installCanvas(t);
            const { createPaintingCanvas } = await import(source.href);
            const first = { width: 300, height: 200 }, next = { width: 200, height: 300 };
            const canvas = createPaintingCanvas(first), body = canvas.object.children[0];
            assert.equal(canvas.object.name, 'painting-canvas');
            assert.equal(canvas.object.children.filter(n => n.name === 'canvas-pin').length, 20);
            assert.equal(body.material[4].map.image, first);
            assert.ok(Math.abs(canvas.placement.height - 1.3 * 2 / 3) < 1e-10);
            const texture = body.material[4].map, version = texture.version;
            canvas.setImage(next); assert.equal(texture.image, next); assert.ok(texture.version > version);
            const resources = new Set([body.geometry, ...body.material, texture, body.material[0].bumpMap,
                canvas.object.children[1].geometry, canvas.object.children[1].material]);
            const disposed = new Map();
            for (const resource of resources) resource.addEventListener('dispose', () => disposed.set(resource, (disposed.get(resource) ?? 0) + 1));
            canvas.dispose(); assert.equal(disposed.size, resources.size);
            assert.ok([...disposed.values()].every(count => count === 1));
        });
    }
});
