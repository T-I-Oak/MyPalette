import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { cardLocations } = await import("../../../src/game/cardLocations.js");

        await t.test('詳細参照のため全カード領域とストックの現在所属を取得する', () => {
            const cards = (...ids) => ids.map(id => ({ id }));
            assert.deepEqual([...cardLocations({ deck: cards('d'), hand: cards('h'), field: cards('f'),
                discard: cards('x'), shipped: cards('s'), stocks: { A: cards('a'), B: cards('b'), C: [] } })],
                [['d', 'deck'], ['h', 'hand'], ['f', 'field'], ['x', 'discard'], ['s', 'shipped'], ['a', 'stock'], ['b', 'stock']]);
        });
    },
});
