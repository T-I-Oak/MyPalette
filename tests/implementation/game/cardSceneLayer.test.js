import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { cardSceneLayer } = await import("../../../src/game/cardSceneLayer.js");

        await t.test('他カードの演出中も場に留まるカードはボードの背面を維持する', () => {
            assert.equal(cardSceneLayer('field', false), 'main');
            assert.equal(cardSceneLayer('stock', false), 'panel');
            assert.equal(cardSceneLayer('field', true), 'moving');
            assert.equal(cardSceneLayer('hand', false), 'main');
        });
    },
});
