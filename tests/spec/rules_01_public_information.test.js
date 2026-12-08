import { japaneseCardName } from '../../src/cardNames.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../../src/game/engine.js';

const settings = JSON.parse(readFileSync(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));

// These assertions cover values. Screen access is covered by checkAcceptanceInformation.cjs
// and checkDiceList.cjs; an engine state alone does not establish visibility.
test('1.4-1 公開カウンターと各領域の枚数・カード情報を初日から保持する', () => {
    const game = new Game(settings, () => .4), s = game.state;
    assert.deepEqual([s.day, s.fame, s.credit, s.flyers, s.progress, s.orderCost, s.rerolls], [1, 0, 3, 0, 0, 3, 1]);
    assert.deepEqual([s.hand.length, s.field.length, s.shipped.length, s.deck.length, s.discard.length], [4, 0, 0, 3, 0]);
    assert.deepEqual(Object.values(s.stocks).map(cards => cards.length), [8, 15, 15]);
    for (const grade of ['A', 'B', 'C']) {
        assert.equal(s.public[grade], s.stocks[grade][0].id);
        const definition = game.definitions[s.public[grade]];
        assert.ok(japaneseCardName(definition.id)); assert.equal(definition.steps.length, 3);
    }
    for (const card of s.hand) {
        assert.equal(card.step, 0); assert.ok(japaneseCardName(card.id));
        assert.ok(game.step(card).goals.length > 0);
    }
    game.run(game.effects([{ type: 'changeFame', amount: 7 }, { type: 'gainRerolls', count: 2 }]));
    assert.equal(s.fame, 7); assert.equal(s.rerolls, 3);
});

test('1.4-1 所持ダイスは全6面・現在面・使用状態・永続／一時を保持する', () => {
    const game = new Game(settings, () => .4), s = game.state;
    for (const die of s.dice) {
        assert.equal(die.faces.length, 6); assert.equal(die.lifetime, 'permanent');
        assert.equal(die.used, false); assert.ok(Number.isInteger(die.current) && die.current >= 0 && die.current < 6);
        assert.ok(die.faces.every(face => face.color && face.material));
    }
    const die = s.dice[0], before = structuredClone(die.faces);
    game.run(game.effects([{ type: 'useDie', count: 1 }])); game.choose([die.id]);
    assert.equal(die.used, true); assert.deepEqual(die.faces, before);
    assert.ok(s.dice.includes(die));
});

test('1.4-1 予約効果は翌日へ保持するが、画面からの参照は要求上必須ではない', () => {
    const game = new Game(settings, () => .4), s = game.state;
    const die = s.dice[0]; die.faces[die.current] = { special: 'reroll1' };
    s.dice.slice(1).forEach(d => { d.used = true; });
    game.endDay();
    assert.deepEqual(s.reserved, [{ type: 'gainRerolls', count: 1 }]);
    game.nextDay();
    assert.deepEqual(s.reserved, []); assert.equal(s.rerolls, 2);
});
