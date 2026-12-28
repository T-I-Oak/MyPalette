import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { Quaternion, Vec3 } = await import("cannon-es");

        const { topFace, FACE_NORMALS } = await import("../../../src/dice/orientation.js");

        const faces = Array.from({ length: 6 }, () => ({ color: 'yellow', material: 'brush' }));

        await t.test('各ローカル面を上に向けた姿勢と面インデックスが一致する', () => {
            FACE_NORMALS.forEach((normal, index) => {
                const q = new Quaternion().setFromVectors(new Vec3(...normal), new Vec3(0, 1, 0));
                const top = topFace(q);
                assert.equal(top.index, index);
                assert.ok(top.alignment > .999);
            });
        });
    },
});
