import test from 'node:test';
import assert from 'node:assert/strict';
import { canConfirmDiceEffect, canSelectEffectDie } from '../../../src/game/diceEffectSelection.js';

test('個数・全IDの現在の有効性を確認し、未使用でも未確定なら拒否する', () => {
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
