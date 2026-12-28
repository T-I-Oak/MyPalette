import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async changed(t) {
const { playMetrics, playStandardSize, layoutPlay, paintingFacing } = await import("../../../src/game/playLayout.js");

await t.test('作品1組の寸法をN個並べて標準描画寸法にする', () => {
            for (const count of [1, 2, 3, 8]) {
                assert.deepEqual(playStandardSize(count), { width: playMetrics.width * count, height: playMetrics.height });
                assert.deepEqual(layoutPlay(count).map(slot => slot.x), Array.from({ length: count }, (_, i) => i * playMetrics.width));
            }
            assert.deepEqual(layoutPlay(0), []);
            assert.ok(playStandardSize(0).width > 0);
        });

await t.test('余った論理領域の中央へ作品群を配置する', () => {
            const slots = layoutPlay(2, 1200, 900);
            assert.equal(slots[0].x, (1200 - playMetrics.width * 2) / 2);
            assert.equal(slots[0].y, (900 - playMetrics.height) / 2);
            assert.equal((slots[0].x + slots[1].x + playMetrics.width) / 2, 600);
        });

await t.test('向きはエリア内の中央と各作品の位置から幾何的に求める', () => {
            assert.equal(paintingFacing(600, 1200), 0);
            const left = paintingFacing(200, 1200), right = paintingFacing(1000, 1200);
            assert.ok(left > 0); assert.equal(left, -right);
            assert.ok(Math.abs(Math.tan(left) * 2000 - 400) < 1e-9);
            assert.ok(paintingFacing(400, 1200) < left);
            assert.equal(paintingFacing(300, 1000), paintingFacing(200, 800));
        });
    }
});
