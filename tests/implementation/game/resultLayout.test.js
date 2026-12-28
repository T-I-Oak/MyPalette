import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { createPaintingLayout, overlapArea, paintingPolygon, layoutBounds } = await import("../../../src/game/resultLayout.js");

        function randomFor(seed) { return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }; }

        await t.test('union intersection does not count an existing overlap twice', () => {
            const card = { x: 0, y: 0, angle: 0 };
            assert.ok(Math.abs(overlapArea(paintingPolygon(card), [paintingPolygon(card), paintingPolygon(card)]) - 1.5) < 1e-8);
        });

        await t.test('0/1/2/3/20/44 paintings fit a stable logical bounding box and overlap by 10–30%', () => {
            for (const count of [0, 1, 2, 3, 20, 44]) for (const ratio of [.5, 1.5, 3]) for (const seed of [1, 9, 52]) {
                const layout = createPaintingLayout(Array.from({ length: count }, (_, i) => ({ id: String(i) })), ratio, randomFor(seed));
                assert.equal(layout.paintings.length, count);
                const previous = [];
                for (const card of layout.paintings) {
                    assert.ok(Math.abs(card.angle) <= 30);
                    const polygon = paintingPolygon(card);
                    if (previous.length) {
                        const ratio = overlapArea(polygon, previous) / 1.5;
                        assert.ok(ratio >= .1 - 1e-5 && ratio <= .3 + 1e-5, `${count}: ${ratio}`);
                    }
                    previous.push(polygon);
                }
                assert.deepEqual(layout.bounds, layoutBounds(layout.paintings));
                assert.deepEqual(layout, createPaintingLayout(Array.from({ length: count }, (_, i) => ({ id: String(i) })), ratio, randomFor(seed)));
            }
        });
    },
});
