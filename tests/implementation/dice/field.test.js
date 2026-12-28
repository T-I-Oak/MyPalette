import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        // 他ソース・実行環境・協調先とのインタフェース。
        const { fieldContains } = await import("../../../src/dice/field.js");

        const { DiceGroup } = await import("../../../src/dice/DiceGroup.js");

        await t.test('12個のロール中と位置指定後も穴・外縁へ出ない',async()=>{
         const group=new DiceGroup({random:()=>.37});
         for(let i=0;i<12;i++)group.add({id:String(i),faces:Array.from({length:6},()=>({material:'brush',color:'orange'}))});
         group.get('0').setPosition({x:-100,y:2.5,z:100});assert(fieldContains(group.get('0').body.position,1.79));
         const pending=group.roll();
         for(let i=0;i<3600&&group.rolling;i++){
          group.step(1/60);
          for(const die of group.dice)assert(fieldContains(die.body.position,1.79,group.fieldScale));
         }
         const results=await pending;assert(results.every(result=>result.status==='settled'));group.dispose();
        });
    },
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { fieldContains, constrainToField, fieldSpawn, FIELD_POLYGON } = await import("../../../src/dice/field.js");

        await t.test('穴と外縁を避け、絵の具の領域も使える範囲にする',()=>{
         for(const point of [{x:-100,z:0},{x:100,z:20},{x:0,z:-50},{x:0,z:50}])assert(fieldContains(constrainToField(point),1.79));
         assert(!fieldContains({x:9,z:1}));
         assert(fieldContains({x:0,z:-2},1.79));
         assert(fieldContains({x:-8,z:0},1.79));
         for(let i=0;i<12;i++)assert(fieldContains(fieldSpawn(i),1.79));
         for(const [x,z] of FIELD_POLYGON)assert(!fieldContains({x,z},.9));
        });
    },
});
