import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { readTransform, readRect, transformRect, interpolateRect } = await import('../../../../src/ui/areaTransition/geometry.js');
        await t.test('validated geometry is immutable and invalid scales/dimensions fail', () => {
            assert.ok(Object.isFrozen(readTransform({ x: 0, y: -1, scale: 2 })));
            assert.ok(Object.isFrozen(readRect({ x: -1, y: 0, width: 0, height: 2 })));
            for (const scale of [0, -1, Infinity, NaN]) assert.throws(() => readTransform({ x: 0, y: 0, scale }), RangeError);
            assert.throws(() => readRect({ x: 0, y: 0, width: -1, height: 2 }), RangeError);
        });
        await t.test('translation, scale and interpolation use independent exact coordinates', () => {
            const from = { x: 2, y: -4, width: 10, height: 20 }, to = { x: 10, y: 12, width: 30, height: 40 };
            assert.deepEqual(transformRect(from, { x: 100, y: 50, scale: 2 }), { x: 104, y: 42, width: 20, height: 40 });
            assert.deepEqual(interpolateRect(from, to, .25), { x: 4, y: 0, width: 15, height: 25 });
            assert.deepEqual(interpolateRect(from, to, 0), from); assert.deepEqual(interpolateRect(from, to, 1), to);
        });
    },
});
