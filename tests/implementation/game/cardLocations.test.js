import assert from 'node:assert/strict';
import test from 'node:test';
import { cardLocations } from '../../../src/game/cardLocations.js';

test('詳細参照のため全カード領域とストックの現在所属を取得する', () => {
    const cards = (...ids) => ids.map(id => ({ id }));
    assert.deepEqual([...cardLocations({ deck: cards('d'), hand: cards('h'), field: cards('f'),
        discard: cards('x'), shipped: cards('s'), stocks: { A: cards('a'), B: cards('b'), C: [] } })],
        [['d', 'deck'], ['h', 'hand'], ['f', 'field'], ['x', 'discard'], ['s', 'shipped'], ['a', 'stock'], ['b', 'stock']]);
});
