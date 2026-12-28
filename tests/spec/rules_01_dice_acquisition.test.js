import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { Game } = await import("../../src/game/engine.js");

        const settings = JSON.parse(readFileSync(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));

        await t.test('1.4-4 一回の効果列では選択不要の全種類を先に獲得し、選択のたびに追加して最後に一回ロールする', () => {
            const game=new Game(settings,()=>.23,{manualRolls:true}),s=game.state;
            const settle=()=>{const r=s.rollRequest;game.beginRoll(r.id);game.completeRoll(r.id,r.ids.map(id=>({id,status:'settled',index:2})));};
            settle();const before=s.dice.length;
            game.run(game.effects([
                {type:'gainNormalDice',count:1,lifetime:'temporary'},
                {type:'gainColorDice',count:1,colors:'orange_blue',lifetime:'permanent'},
                {type:'gainNormalDice',count:1,lifetime:'permanent'},
                {type:'gainMaterialDice',count:2,material:'brush',lifetime:'temporary'},
            ]));
            assert.equal(s.rollRequest,null);assert.equal(s.pending.acquisitionCount,2);
            assert.equal(s.dice.length,before+3);assert(s.dice.slice(before).every(d=>d.current===null&&!d.used));
            assert.deepEqual([...new Set(s.dice[before].faces.map(f=>f.color))],['orange','blue']);
            assert(s.dice.slice(before+1).every(d=>d.faces.every(f=>f.material==='brush')));
            const first=structuredClone(s.pending.options[1].faces);game.choose(['1']);
            assert.equal(s.rollRequest,null);assert.equal(s.dice.length,before+4);
            assert.deepEqual(s.dice.at(-1).faces,first);assert.equal(s.dice.at(-1).lifetime,'temporary');assert.equal(s.dice.at(-1).current,null);
            const second=structuredClone(s.pending.options[2].faces);game.choose(['2']);
            assert.equal(s.pending,null);assert.equal(s.dice.length,before+5);
            assert.deepEqual(s.dice.at(-1).faces,second);assert.equal(s.dice.at(-1).lifetime,'permanent');
            assert.deepEqual(s.rollRequest.ids,s.dice.slice(before).map(d=>d.id));
            settle();assert.equal(s.rollRequest,null);assert.equal(game.task,null);assert(s.dice.slice(before).every(d=>d.current===2));
        });

        await t.test('1.4-4 候補選択がない混在獲得もすべて追加した後で一回ロールする', () => {
            const game=new Game(settings,()=>.23,{manualRolls:true}),s=game.state;
            const settle=()=>{const r=s.rollRequest;game.beginRoll(r.id);game.completeRoll(r.id,r.ids.map(id=>({id,status:'settled',index:0})));};
            settle();const before=s.dice.length;
            game.run(game.effects([{type:'gainMaterialDice',count:2,material:'brush',lifetime:'temporary'},{type:'gainColorDice',count:1,colors:'orange_blue',lifetime:'permanent'}]));
            assert.equal(s.pending,null);assert.equal(s.dice.length,before+3);assert.equal(s.rollRequest.ids.length,3);
            assert(s.dice.slice(before).every(d=>d.current===null));settle();assert.equal(game.task,null);
        });
    },
});
