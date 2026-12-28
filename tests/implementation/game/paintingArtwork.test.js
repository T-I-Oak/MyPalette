import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { artworkLayers, artworkMask, artworkMaskLine, paintingSize } = await import("../../../src/game/paintingArtwork.js");

        await t.test('カードとカンバスが共有する全ステップのレイヤーを定義する', () => {
            assert.deepEqual(artworkLayers(0), [{ step: 1, masked: true }]);
            assert.deepEqual(artworkLayers(1), [{ step: 1, masked: false }, { step: 2, masked: true }]);
            assert.deepEqual(artworkLayers(2), [{ step: 2, masked: false }, { step: 3, masked: true }]);
            assert.deepEqual(artworkLayers(3), [{ step: 3, masked: false }]);
            assert.deepEqual(paintingSize, { width: 1536, height: 1024 });
        });

        await t.test('CSSの135度・21〜80%マスクを同じ矩形のCanvasへ対応させる', () => {
            assert.equal(artworkMask.css, 'linear-gradient(135deg, transparent 21%, #000 80%)');
            assert.deepEqual([artworkMask.start, artworkMask.end], [.21, .8]);
            const actual = artworkMaskLine(1536, 1024);
            const expected = [128, -128, 1408, 1152];
            actual.forEach((value, index) => assert.ok(Math.abs(value - expected[index]) < 1e-9));
        });
    },
});
