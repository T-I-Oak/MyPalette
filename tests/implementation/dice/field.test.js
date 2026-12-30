import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { fieldContains, FIELD_MARGIN } = await import('../../../src/dice/field.js');
        const { DiceGroup } = await import('../../../src/dice/DiceGroup.js');
        const faces = Array.from({ length: 6 }, () => ({ material: 'brush', color: 'orange' }));
        const margin = FIELD_MARGIN - .01;

        await t.test('範囲外の位置指定を有効範囲内へ補正する', () => {
            const group = new DiceGroup();
            try {
                const die = group.add({ id: 'position', faces });
                die.setPosition({ x: -100, y: 2.5, z: 100 });
                assert.ok(fieldContains(die.body.position, margin));
                assert.equal(die.body.position.y, 2.5);
            } finally { group.dispose(); }
        });
        await t.test('30個の実物理ロールを観測し、拡大前後も全ダイスが有効範囲内に留まる', async () => {
            let seed = 729;
            const group = new DiceGroup({ random: () => {
                seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
                return seed / 2 ** 32;
            } });
            for (let i = 0; i < 30; i++) group.add({ id: String(i), faces });
            const pending = group.roll();
            // 再投入監視の12秒を2周期分観測する。全個の確定期限ではない。
            const step = 1 / 60, observationSeconds = 24;
            const frames = Math.round(observationSeconds / step);
            try {
                for (let frame = 0; frame < frames; frame++) {
                    // 拡大時の境界も、偶然の再投入回数に依存せず確認する。
                    if (frame === frames / 2) group.expandField();
                    group.step(step);
                    for (const die of group.dice) assert.ok(fieldContains(die.body.position, margin, group.fieldScale),
                        JSON.stringify({ frame, id: die.id, position: die.body.position, scale: group.fieldScale }));
                }
                assert.equal(group.dice.length, 30);
                assert.ok(group.fieldScale > 1);
            } finally { group.dispose(); await pending; }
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
