import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { isDiceEffectSelection, canConfirmDiceEffect, canSelectEffectDie } = await import('../../../src/game/diceEffectSelection.js');

        await t.test('選択対象はdice要求の5効果だけで、未設定・別種・未知効果を拒否する', () => {
            for (const effectType of ['reroll', 'changeColor', 'changeMaterial', 'changeSpecialFace', 'useDie']) {
                assert.equal(isDiceEffectSelection({ kind: 'dice', effectType }), true);
                assert.equal(isDiceEffectSelection({ kind: 'card', effectType }), false);
            }
            for (const request of [null, undefined, {}, { kind: 'dice', effectType: 'gainNormalDice' }])
                assert.equal(isDiceEffectSelection(request), false);
        });

        await t.test('個数・全IDの現在の有効性を確認し、未使用でも未確定なら拒否する', () => {
            const dice = Array.from({length:4}, (_, i) => ({id:String(i),used:false,current:0,faces:[{color:'red',material:'brush'}]}));
            const request = {kind:'dice',effectType:'useDie',min:2,max:2,options:dice.map(({id})=>({id}))};
            for (const [ids,valid] of [[[],false],[['0'],false],[['0','1'],true],[['0','1','2'],false],[['0','missing'],false]]) {
                assert.equal(canConfirmDiceEffect(request,new Set(ids),dice), valid);
            }
            for (const invalid of [{used:true},{current:null},{current:6},{current:-1}]) {
                const invalidDice = [{...dice[0],...invalid},...dice.slice(1)];
                assert.equal(canConfirmDiceEffect(request,new Set(['0','1']),invalidDice),false);
                assert.equal(canSelectEffectDie(request,invalidDice[0]),false);
            }
            assert.equal(canConfirmDiceEffect(null,new Set(),dice),false);
            assert.equal(canSelectEffectDie(request,{...dice[0],id:'missing'}),false);
        });

        await t.test('可変個数の下限・上限と空選択を扱い、入力を変更しない', () => {
            const dice = [0, 1, 2].map(id => ({ id: String(id), used: false, current: 0, faces: [{ special: 'fame1' }] }));
            const request = { kind: 'dice', effectType: 'reroll', min: 1, max: 2, options: dice.map(({ id }) => ({ id })) };
            const before = structuredClone({ dice, request });
            for (const [ids, expected] of [[[], false], [['0'], true], [['0', '1'], true], [['0', '1', '2'], false]])
                assert.equal(canConfirmDiceEffect(request, new Set(ids), dice), expected);
            assert.equal(canConfirmDiceEffect({ ...request, min: 0 }, new Set(), dice), true);
            assert.deepEqual({ dice, request }, before);
        });
    }
});
