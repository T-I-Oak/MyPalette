import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { Game } = await import("../../src/game/engine.js");

        const settings = JSON.parse(readFileSync(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));

        await t.test('effect steps are tracked across retreat and re-arrival inside generators', () => {
            const game = new Game(settings, () => .4), card = game.state.hand[0];
            const change = step => { game.run(game.effects([{ type: 'changeCardStep', step }])); game.choose([card.id]); };
            change(2); game.state.day = 2; change(0); change(2); change(2);
            assert.deepEqual(game.journal.snapshot().progress.map(e => [e.day, e.fromStep, e.card.step]),
                [[1, 0, 2], [2, 2, 0], [2, 0, 2]]);
        });

        await t.test('shipping records the peak before reward selection and credit records once', () => {
            const game = new Game(settings, () => .4), s = game.state, card = s.hand.pop();
            card.step = 2; s.field.push(card);
            game.definitions[card.id].steps[2].achievementEffects = [{ type: 'useDie', count: 1 }];
            game.run(game.finishAchievement(card));
            assert.ok(s.pending);
            assert.equal(game.journal.snapshot().progress[0].card.step, 3);
            assert.equal(s.maxCredit, 4);
            assert.equal(s.maxCreditDay, 1);
        });

        await t.test('credit-zero notification precedes final fame and final snapshot includes it', async () => {
            let observed;
            const game = new Game(settings, () => .4, { onEnding: state => { observed = { phase: state.phase, fame: state.fame, credit: state.credit }; } });
            const s = game.state;
            s.credit = 1;
            for (const die of s.dice) { die.used = false; die.faces[die.current] = { color: 'red', material: 'brush' }; }
            const special = structuredClone(s.dice[0]); special.id = 'special'; special.faces[special.current] = { special: 'fame1' }; s.dice.push(special);
            const before = structuredClone(s.hand);
            game.endDay();
            assert.deepEqual(observed, { phase: 'end', fame: 0, credit: 0 });
            assert.equal(s.phase, 'finished');
            assert.equal(game.result().fame, 1);
            const { emptyRecords, recordResult } = await import('../../src/game/personalRecords.js');
            const records = recordResult(emptyRecords(), game.result(), 100);
            assert.equal(records.totalGames, 1);
            assert.equal(records.results[0].fame, 1);
            assert.deepEqual(s.hand, before);
            assert.throws(() => game.nextDay());
        });

        await t.test('initial commissions and reacquired paintings retain acquisition-time snapshots', () => {
            const game = new Game(settings, () => .4), s = game.state;
            assert.equal(game.journal.snapshot().requests.length, 7);
            const card = s.hand[0];
            const initial = game.journal.snapshot().requests.find(event => event.card.id === card.id);
            card.step = 2;
            assert.equal(initial.card.step, 0);
            game.run(game.effects([{ type: 'exchangeCards', count: 1 }]));
            game.choose([card.id]);
            const declined = game.journal.snapshot().declines.at(-1);
            assert.equal(declined.card.id, card.id);
            assert.equal(declined.card.step, 2);
            assert.equal(declined.day, 1);
            const acquired = s.pending.options[0].id;
            game.choose([acquired]);
            assert.equal(game.journal.snapshot().requests.length, 8);
            assert.equal(game.journal.snapshot().requests.at(-1).card.id, acquired);
            assert.equal(game.journal.snapshot().requests.at(-1).card.step, 0);
        });

        await t.test('ordinary advancement records its actual previous step; drawing and cleanup are not declines', () => {
            const game = new Game(settings, () => .4), s = game.state, card = s.hand.pop();
            game.definitions[card.id].steps[0].achievementEffects = [];
            s.field.push(card); game.run(game.finishAchievement(card));
            assert.deepEqual(game.journal.snapshot().progress.map(e => [e.fromStep, e.card.step]), [[0, 1]]);
            game.draw(1);
            assert.deepEqual(game.journal.snapshot().declines, []);
        });
    },
});
