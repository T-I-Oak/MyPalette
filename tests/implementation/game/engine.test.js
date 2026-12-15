import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../../../src/game/engine.js';
const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url), 'utf8'));
const make = () => new Game(settings, () => .4);
test('initial setup, cloned definitions and day start', () => {
    const game = make(), s = game.state;
    assert.equal(s.day, 1); assert.equal(s.credit, 3); assert.equal(s.hand.length, 4);
    assert.equal(s.deck.length, 3); assert.equal(s.stocks.A.length, 8);
    assert.equal(s.dice.length, 3); assert.equal(s.rerolls, 1);
    s.hand[0].step = 2;
    assert.equal(settings.cards[0].step, undefined);
});
test('effect sequence pauses, blocks unrelated actions, validates choices and resumes', () => {
    const game = make(), s = game.state;
    game.run(game.effects([{ type: 'changeColor', color: 'red' }, { type: 'changeFame', amount: 7 }]));
    assert.equal(s.pending.kind, 'dice'); assert.equal(s.fame, 0);
    assert.throws(() => game.play(s.hand[0].id));
    assert.throws(() => game.endDay());
    assert.throws(() => game.choose(['missing']));
    game.choose([s.dice[0].id]);
    assert.equal(s.dice[0].faces[s.dice[0].current].color, 'red');
    assert.equal(s.fame, 7); assert.equal(s.pending, null);
});
test('achievement consumes dice and ships with increased credit before reward selection', () => {
    const game = make(), s = game.state, card = s.hand.pop();
    card.step = 2; s.field = [card];
    game.definitions[card.id].steps[2] = { goals: [{ color: 'red', material: null }], playEffects: [],
        achievementEffects: [{ type: 'useDie', count: 1 }] };
    s.dice[0].faces[s.dice[0].current] = { color: 'red', material: 'brush' };
    game.achieve(card.id, [s.dice[0].id]);
    assert.equal(s.dice[0].used, true); assert.equal(card.step, 3);
    assert.equal(s.field.length, 0); assert.equal(s.shipped[0], card); assert.equal(s.credit, 4);
    assert.throws(() => game.choose([s.dice[0].id]));
    game.choose([s.dice[1].id]);
    assert.equal(card.step, 3); assert.equal(s.shipped.length, 1); assert.equal(s.credit, 4);
});

test('achievement discards before rewards and can draw the achieved card on deck refill', () => {
    const game = make(), s = game.state, card = s.hand.pop();
    s.field = [card]; s.deck = []; s.discard = [];
    const die = s.dice[0];
    const goals = [{ ...die.faces[die.current] }];
    game.definitions[card.id].steps[0] = { goals, playEffects: [], achievementEffects: [{ type: 'drawCards', count: 1 }] };
    game.definitions[card.id].steps[1].achievementEffects = [{ type: 'changeFame', amount: 99 }];
    game.achieve(card.id, [die.id]);
    assert.equal(card.step, 1); assert.equal(s.field.length, 0);
    assert.equal(s.hand.at(-1), card); assert.equal(s.discard.length, 0);
    assert.equal(s.fame, 0, 'rewards come from the achieved step, not the next step');
    assert.deepEqual(s.effectNotices.at(-1).effects, [{ type: 'drawCards', count: 1 }]);
    const moved = s.logs.findIndex(line => line.includes(`${card.id}をステップ1で捨て札へ`));
    const reward = s.logs.findIndex(line => line.includes('効果：'));
    assert.ok(moved >= 0 && moved < reward);
});
test('turn end consumes specials then two flyer dice, reduces credit and removes temporary dice', () => {
    const game = make(), s = game.state;
    s.discard.push(...s.hand.splice(0));
    s.dice[0].faces[s.dice[0].current] = { special: 'fame1' };
    s.dice.push({ ...structuredClone(s.dice[1]), id: 'extra', lifetime: 'temporary' });
    game.endDay();
    assert.equal(s.phase, 'betweenDays'); assert.equal(s.credit, 2);
    assert.equal(s.flyers, 1); assert.equal(s.progress, 0); assert.equal(s.dice.length, 3);
    assert.equal(s.reserved.length, 0); assert.equal(s.rerolls, 0);
    assert.equal(s.fame, 1);
    assert.equal(s.dayEndDice.length, 4);
    assert.equal(s.dayEndDice.at(-1).id, 'extra');
    assert.equal(s.dayEndDice.at(-1).used, false);
    assert.equal(s.dayEndDice[0].used, true);
    game.nextDay(); assert.equal(s.fame, 1); assert.equal(s.day, 2);
    assert.equal(s.dayEndDice, null);
});

test('play and achievement resolve fame first and preserve order across choices', () => {
    const game = make(), s = game.state, card = s.hand[0];
    const die = s.dice[0];
    die.faces[die.current] = { color: 'red', material: 'brush' };
    const effects = [{ type: 'changeColor', color: 'red' }, { type: 'changeFame', amount: 3 },
        { type: 'gainRerolls', count: 1 }, { type: 'changeFame', amount: -1 }];
    game.definitions[card.id].steps[0] = {
        goals: [{ color: 'red', material: null }], playEffects: effects, achievementEffects: effects,
    };
    game.play(card.id);
    assert.equal(s.fame, 2);
    assert.equal(s.rerolls, 1);
    assert.deepEqual(s.effectNotices.at(-1).effects, effects);
    game.choose([die.id]);
    assert.equal(s.fame, 2);
    assert.equal(s.rerolls, 2);
    game.achieve(card.id, [die.id]);
    assert.equal(s.fame, 4);
    assert.equal(s.rerolls, 2);
    assert.deepEqual(s.effectNotices.at(-1).effects, effects);
    assert.deepEqual(s.logs.slice(-3), [effects[1], effects[3], effects[0]]
        .map(effect => `${s.day}日目：効果：${game.effectLabel(effect)}`));
    game.choose([s.dice[1].id]);
    assert.equal(s.fame, 4);
    assert.equal(s.rerolls, 3);
    assert.equal(s.pending, null);
});

test('day end applies all unused fame faces only after day-end requests and before either outcome', () => {
    for (const lastDay of [false, true]) {
        const game = new Game(settings, () => .4, { manualDayStart: true, manualDayEnd: true }), s = game.state;
        game.beginDay();
        for (let i = 0; i < 3; i++) {
            const die = game.makeDie([{ special: 'fame1' }], 'temporary');
            die.used = i === 2;
            s.dice.push(die);
        }
        s.credit = lastDay ? 1 : 3;
        game.endDay();
        assert.ok(s.dice.slice(-3).every(die => die.used));
        assert.deepEqual(s.reserved, []);
        assert.ok(s.dayEndRequest);
        while (s.dayEndRequest && s.dayEndRequest.kind !== 'cleanup') {
            assert.equal(s.fame, 0);
            game.completeDayEndRequest(s.dayEndRequest);
        }
        if (!lastDay) {
            assert.deepEqual(s.dayEndRequest, { kind: 'cleanup' });
            assert.equal(s.phase, 'end');
            assert.equal(s.fame, 0);
            assert.ok(Object.values(s.public).every(id => id === null));
            game.completeDayEndRequest(s.dayEndRequest);
        }
        assert.equal(s.fame, 2);
        if (lastDay) {
            assert.equal(s.phase, 'finished');
            assert.match(s.logs.at(-1), /ゲーム終了：名声2/);
        } else {
            game.nextDay();
            assert.equal(s.phase, 'awaitingStart');
            assert.equal(s.fame, 2);
            game.beginDay();
            assert.equal(s.fame, 2);
        }
    }
});
test('normal multi acquisition adds each chosen die unresolved and rolls after all candidates', () => {
    const accepted = [];
    const game = new Game(settings, () => .4, { onCandidateAcquired: id => accepted.push(id) });
    const s = game.state;
    game.run(game.effects([{ type: 'gainNormalDice', count: 2, lifetime: 'temporary' }]));
    game.choose(['0']); assert.equal(s.dice.length, 4);
    assert.equal(s.dice.at(-1).current, null);
    assert.equal(accepted.length, 1);
    game.choose(['2']); assert.equal(s.dice.length, 5);
    assert.deepEqual(accepted, s.dice.slice(3).map(die => die.id));
    assert.equal(s.dice.at(-1).used, false);
});
test('empty stock exchange returns then exposes same card, resetting step', () => {
    const game = make(), s = game.state;
    s.stocks = { A: [], B: [], C: [] }; s.public = { A: null, B: null, C: null };
    s.hand = [s.hand[0]]; const card = s.hand[0]; card.step = 2;
    game.run(game.effects([{ type: 'exchangeCards', count: 1 }]));
    game.choose([card.id]); assert.equal(s.public.A, card.id);
    game.choose([card.id]); assert.equal(s.hand.length, 1); assert.equal(card.step, 0);
});
test('flyer ordering consumes flyers with empty stocks when credit remains', () => {
    const game = make(), s = game.state;
    s.hand = []; s.stocks = { A: [], B: [], C: [] }; s.public = { A: null, B: null, C: null };
    s.flyers = 2; s.progress = 1;
    game.endDay();
    assert.equal(s.flyers, 0); assert.equal(s.orderCost, 5); assert.equal(s.progress, 1);
    assert.equal(s.credit, 2); assert.equal(s.phase, 'betweenDays'); assert.equal(s.pending, null);
});
test('flyers are consumed before credit reaches zero even with empty stocks', () => {
    const game = make(), s = game.state;
    s.hand = []; s.stocks = { A: [], B: [], C: [] }; s.public = { A: null, B: null, C: null };
    s.flyers = 2; s.progress = 1; s.credit = 1;
    s.dice.push({ ...structuredClone(s.dice[0]), id: 'four' });
    game.endDay();
    assert.equal(s.flyers, 0); assert.equal(s.orderCost, 5); assert.equal(s.progress, 1);
    assert.equal(s.credit, 0); assert.equal(s.phase, 'finished'); assert.equal(s.pending, null);
});


test('game owns peak credit, first arrival and journal occurrence order', () => {
    const game = make(), s = game.state;
    assert.equal(s.maxCredit, 3); assert.equal(s.maxCreditDay, 1);
    const ship = () => {
        const card = s.hand.pop(); card.step = 2; s.field.push(card);
        game.definitions[card.id].steps[2] = { goals: [], playEffects: [], achievementEffects: [] };
        game.run(game.finishAchievement(card));
    };
    ship(); assert.equal(s.maxCredit, 4); assert.equal(s.maxCreditDay, 1);
    s.credit = 3; s.day = 2; ship();
    assert.equal(s.maxCredit, 4); assert.equal(s.maxCreditDay, 1);
    s.day = 3; ship(); assert.equal(s.maxCredit, 5); assert.equal(s.maxCreditDay, 3);
    s.phase = 'finished';
    const result = game.result();
    assert.equal(result.maxCredit, 5); assert.equal(result.maxCreditDay, 3);
    assert.deepEqual(result.journal.credit, { value: 5, day: 3, order: s.maxCreditOrder });
    assert.ok(result.journal.progress.at(-1).order < result.journal.credit.order);
    result.journal.credit.value = 99; assert.equal(game.result().maxCredit, 5);
    const fresh = make(); fresh.state.phase = 'finished';
    fresh.state.credit = 0;
    assert.equal(fresh.result().maxCredit, 3); assert.equal(fresh.result().maxCreditDay, 1);
    assert.equal(fresh.result().journal.credit, null);
});
