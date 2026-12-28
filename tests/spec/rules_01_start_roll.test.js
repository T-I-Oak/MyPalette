import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { Game } = await import("../../src/game/engine.js");

        const settings = JSON.parse(readFileSync(new URL('../../public/data/cards.json', import.meta.url)));
        const make = () => new Game(settings, () => .4, { manualStartRoll: true });
        const results = game => game.state.rollRequest.ids.map((id, index) => ({ id, status: 'settled', index: index % 6 }));

        await t.test('ターン開始は空中待機し、開始ボタンと全物理結果の確定まで後続処理を止める', () => {
            const game = make(), s = game.state;
            assert.equal(s.phase, 'start');
            assert.equal(s.rollRequest.status, 'ready');
            assert(s.dice.every(die => die.current === null));
            assert.equal(s.pending, null);
            assert.throws(() => game.endDay());
            assert.throws(() => game.reroll());
            assert.throws(() => game.completeStartRoll(s.rollRequest.id, results(game)));
            const id = s.rollRequest.id;
            game.beginStartRoll(id);
            assert.throws(() => game.beginStartRoll(id));
            assert.throws(() => game.completeStartRoll(id, results(game).slice(1)));
            assert(s.dice.every(die => die.current === null));
            const settled = results(game);
            game.completeStartRoll(id, settled);
            assert.equal(s.phase, 'play');
            assert.equal(s.rollRequest, null);
            assert.deepEqual(s.dice.map(die => die.current), settled.map(result => result.index));
            assert.throws(() => game.completeStartRoll(id, settled));
        });

        await t.test('翌日の予約効果はロール待機前に解決し、古いロール要求では開始しない', () => {
            const game = make(), s = game.state;
            const id = s.rollRequest.id;
            assert(s.dice.every(die => die.current === null));
            game.beginStartRoll(id); game.completeStartRoll(id, results(game));
            game.endDay();
            s.reserved = [{ type: 'gainRerolls', count: 2 }];
            game.nextDay();
            assert.equal(s.rerolls, 3);
            assert.notEqual(s.rollRequest.id, id);
            assert.throws(() => game.beginStartRoll(id));
            game.beginStartRoll(s.rollRequest.id);
            game.completeStartRoll(s.rollRequest.id, results(game));
            assert.equal(s.rerolls, 3);
            assert.equal(s.phase, 'play');
        });

        await t.test('予約された獲得効果の選択を先に解決し、獲得分を含めた全ダイスを待機する', () => {
            const game = make(), s = game.state;
            game.beginStartRoll(s.rollRequest.id);
            game.completeStartRoll(s.rollRequest.id, results(game));
            s.dice[0].faces[s.dice[0].current] = { special: 'temporaryNormal1' };
            s.dice[1].faces[s.dice[1].current] = { special: 'temporaryBrush1' };
            game.endDay();
            game.nextDay();
            assert.equal(s.phase, 'start');
            assert.equal(s.pending.kind, 'candidates');
            assert.equal(s.dice.length,4);assert.equal(s.dice.at(-1).current,null);
            assert.equal(s.rollRequest, null);
            game.choose([s.pending.options[0].id]);
            assert.equal(s.pending, null);
            assert.equal(s.dice.length, 5);
            assert.equal(s.rollRequest.reason, 'start');
            assert.deepEqual(s.rollRequest.ids, s.dice.map(die => die.id));
            assert(s.dice.every(die => die.current === null));
            game.beginStartRoll(s.rollRequest.id);
            game.completeStartRoll(s.rollRequest.id, results(game));
            assert.equal(s.phase, 'play');
            assert.equal(s.rollRequest, null);
        });

        await t.test('翌朝の混在する通常獲得も連続選択し、全体の開始ロールへ一度だけ合流する', () => {
            const game=make(),s=game.state;
            game.beginStartRoll(s.rollRequest.id);game.completeStartRoll(s.rollRequest.id,results(game));
            game.endDay();s.reserved=[{type:'gainNormalDice',count:1,lifetime:'temporary'},{type:'gainNormalDice',count:1,lifetime:'permanent'}];
            game.nextDay();const first=s.pending;
            assert.equal(first.acquisitionCount,2);game.choose(['0']);
            assert.equal(s.rollRequest,null);assert.equal(s.pending.acquisition,first.acquisition);
            game.choose(['1']);assert.equal(s.pending,null);assert.equal(s.rollRequest.reason,'start');
            assert.equal(s.rollRequest.ids.length,5);assert(s.dice.every(d=>d.current===null));
            assert.deepEqual(s.dice.slice(-2).map(d=>d.lifetime),['temporary','permanent']);
            game.beginStartRoll(s.rollRequest.id);game.completeStartRoll(s.rollRequest.id,results(game));
            assert.equal(s.phase,'play');assert.equal(game.task,null);
        });
    },
});
