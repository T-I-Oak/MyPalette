import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { canvasPlacement } = await import('../../../../src/game/easel/canvasPlacement.js');

        await t.test('landscape, square and portrait canvases share width, bottom and backing plane', () => {
            for (const [width, height, expectedHeight] of [[1536, 1024, 1.3 * 2 / 3], [100, 100, 1.3], [100, 200, 2.6]]) {
                const placement = canvasPlacement(width, height);
                assert.equal(placement.width, 1.3); assert.equal(placement.depth, .05);
                assert.ok(Math.abs(placement.height - expectedHeight) < 1e-12);
                assert.ok(Math.abs(placement.center[1] - placement.height / 2 - .7375) < 1e-12);
                assert.ok(Math.abs(placement.center[2] - placement.depth / 2 - .2525) < 1e-12);
                assert.ok(Math.abs(placement.top - (.7375 + expectedHeight)) < 1e-12);
            }
        });
    },
});
