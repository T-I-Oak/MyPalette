import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/effects.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        const { resolveEffects } = await import(source.href);
        await t.test('名声・権利・使用済み解除は指定値だけを状態へ反映する', () => {
            const state = { fame: 4, rerolls: 2, dice: [{ used: true }, { used: false }] };
            const game = { state, log() {}, effectLabel: e => e.type };
            assert.deepEqual([...resolveEffects(game, [{ type: 'changeFame', amount: -2 }, { type: 'gainRerolls', count: 3 }, { type: 'refreshDice' }])], []);
            assert.deepEqual(state, { fame: 2, rerolls: 5, dice: [{ used: false }, { used: false }] });
        });
    },
    async always(t) {
        const { acquire, stockCards, resolveEffects, specialEffects } = await import(source.href);
        await t.test('隣接獲得の選択を順番に通知し、makeDieと一括rollへ渡す', () => {
            const calls = [], state = { phase: 'play', dice: [] };
            const game = { state, random: () => .4, log() {}, effectLabel: e => e.type,
                makeDie(faces, lifetime) { const d = { id: 'D' + (state.dice.length + 1), faces, lifetime }; calls.push(['make', lifetime]); return d; },
                *rollDice(dice, reason) { calls.push(['roll', dice.map(d => d.id), reason]); },
                onCandidateAcquired(id) { calls.push(['acquired', id]); } };
            const flow = acquire(game, { type: 'gainNormalDice', count: 1, lifetime: 'permanent' },
                [{ type: 'gainNormalDice', count: 1, lifetime: 'temporary' }]);
            const first = flow.next().value;
            assert.equal(first.kind, 'candidates'); assert.equal(first.options.length, 3);
            assert.deepEqual([first.acquisitionIndex, first.acquisitionCount], [1, 2]);
            const second = flow.next(['0']).value;
            assert.equal(second.acquisition, first.acquisition);
            assert.deepEqual([second.acquisitionIndex, second.acquisitionCount], [2, 2]);
            assert.equal(flow.next(['1']).done, true);
            assert.deepEqual(state.dice.map(d => [d.lifetime, d.current]), [['permanent', null], ['temporary', null]]);
            assert.deepEqual(calls.at(-1), ['roll', ['D1', 'D2'], 'acquire']);
        });
        await t.test('公開カード更新をjournalへ通知し、drawとrollを対象だけに委譲する', () => {
            const card = { id: 'A01', step: 1 }, calls = [];
            const game = { state: { day: 2, public: { A: 'A01' }, stocks: { A: [card, { id: 'A02', step: 0 }] }, hand: [], dice: [] },
                log() {}, effectLabel: e => e.type, journal: { request(day, value) { calls.push([day, value]); } },
                *drawCards(count) { calls.push(['draw', count]); } };
            const flow = stockCards(game, 1, 'hand'); assert.equal(flow.next().value.kind, 'stock'); flow.next(['A01']);
            assert.equal(game.state.hand[0], card); assert.equal(game.state.public.A, 'A02'); assert.deepEqual(calls, [[2, card]]);
            [...resolveEffects(game, [{ type: 'drawCards', count: 2 }])]; assert.deepEqual(calls.at(-1), ['draw', 2]);
            assert.deepEqual(specialEffects([{ used: true, current: 0, faces: [{ special: 'fame1' }] }]), []);
        });
    }
});
