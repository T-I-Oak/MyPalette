import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {

        const { createDieGeometry } = await import("../../../src/dice/geometry.js");

        const { FACE_NORMALS } = await import("../../../src/dice/orientation.js");

        const faces = Array.from({ length: 6 }, () => ({ color: 'yellow', material: 'brush' }));

        await t.test('描画ライブラリの6マテリアル順が上面判定用の法線と一致する', () => {
            const geometry = createDieGeometry();
            geometry.groups.forEach(({ start, count, materialIndex }) => {
                const normal = geometry.attributes.normal;
                const mean = [0, 0, 0];
                for (let vertex = start; vertex < start + count; vertex++) {
                    mean[0] += normal.getX(vertex); mean[1] += normal.getY(vertex); mean[2] += normal.getZ(vertex);
                }
                const length = Math.hypot(...mean);
                mean.forEach((value, axis) => assert.ok(Math.abs(value / length - FACE_NORMALS[materialIndex][axis]) < 1e-6));
            });
            geometry.dispose();
        });
    },
});
