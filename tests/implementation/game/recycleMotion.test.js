import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('deck配置とカード厚みを再構成の開始姿勢へ受け渡す', async () => {
            const { recycleFrame } = await import('../../../src/game/recycleMotion.js');
            const { layoutDeck } = await import('../../../src/game/deckLayout.js');
            const { stockMetrics } = await import('../../../src/game/stockLayout.js');
            const input = { width: 454, height: 609, count: 2, index: 0, placement: { x: 0, y: 0, angle: 0 } };
            const slot = layoutDeck(input.width, input.height), frame = recycleFrame(input, 0);
            assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y) && Number.isFinite(stockMetrics.thickness));
            assert.equal(frame.x, slot.x); assert.equal(frame.y, slot.y - stockMetrics.thickness);
        });
    },
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。

        const { recycleFrame, recycleTiming } = await import("../../../src/game/recycleMotion.js");

        await t.test('全カード同時の横移動はサイン補間、薄い面を経て裏面になり、ずれを解消する', () => {
            const input = { width: 454, height: 609, count: 4, index: 0, placement: { x: 24, y: 8, angle: 10 } };
            const start = recycleFrame(input, 0);
            const edge = recycleFrame(input, recycleTiming.spread);
            const stacked = recycleFrame(input, recycleTiming.spread + recycleTiming.gather);
            assert.equal(start.flip, 0);
            assert.equal(edge.flip, 90);
            assert.equal(stacked.flip, 180);
            assert.deepEqual(stacked.placement, { x: 0, y: 0, angle: 0 });
            const next = recycleFrame({ ...input, index: 1 }, recycleTiming.spread + recycleTiming.gather);
            assert.equal(next.x, stacked.x);
            assert.equal(next.y - stacked.y, 1.5);
            const quarter = recycleFrame(input, recycleTiming.spread / 4);
            assert.ok(Math.abs((quarter.x - start.x) / (edge.x - start.x) - (1 - Math.cos(Math.PI / 4)) / 2) < 1e-9);
        });
    },
});
