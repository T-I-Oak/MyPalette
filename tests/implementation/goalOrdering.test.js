import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { sortGoals, sortDocumentGoals } = await import("../../src/goalOrdering.js");

        const { createDocument, readDocument, serializeDocument } = await import("../../src/cardData.js");

        const { goalProbability } = await import("../../src/goalProbability.js");

        await t.test('保存時に全カード・全ステップを並べ替え、元の編集状態と効果順を変更しない', () => {
            const data = createDocument();
            for (const card of data.cards) for (const step of card.steps) {
                step.goals=[{material:null,color:'red'},{material:'brush',color:null}];
                step.playEffects=[{type:'drawCards',count:2},{type:'useDie',count:1}];
            }
            const before=structuredClone(data);
            const saved=readDocument(serializeDocument(data));
            assert.deepEqual(saved,sortDocumentGoals(data));
            assert.deepEqual(data,before);
            for (const card of saved.cards) for (const step of card.steps) {
                assert.equal(step.goals[0].material,'brush');
                assert.deepEqual(step.playEffects,[{type:'drawCards',count:2},{type:'useDie',count:1}]);
            }
        });

        await t.test('ソートは重複目標・ORの意味・達成確率を保持する', () => {
            const goals=[{material:'pastel',color:null},{material:null,color:'red'},{material:null,color:'red'}, {material:'brush',color:'orange',join:'or'},{material:'brush',color:'orange'}];
            const sorted=sortGoals(goals);
            assert.equal(sorted.length,goals.length);
            for(const n of [2,3,4]) assert.ok(Math.abs(goalProbability(goals,n)-goalProbability(sorted,n))<1e-10);
            assert.deepEqual(sortGoals([]),[]);
        });
    },
    async changed(t) {
        const { sortGoals } = await import("../../src/goalOrdering.js");

        const { MATERIALS, COLORS } = await import("../../src/effectCatalog.js");

        const { goalGroups } = await import("../../src/goalGroups.js");

        await t.test('画材を第1キー、色を第2キーとし、未指定を各キーの末尾に置く', () => {
            const expected = [...MATERIALS,null].flatMap(material => [...COLORS,null].map(color => ({material,color})));
            const input = [...expected].reverse();
            assert.deepEqual(sortGoals(input), expected);
            assert.deepEqual(input, [...expected].reverse());
        });

        await t.test('ANDブロック内を先に並べ替え、ORブロックを辞書順・短い接頭辞優先で並べる', () => {
            const input = [
                {material:'pastel',color:'red'}, {material:'brush',color:'blue'},
                {material:'brush',color:'blue',join:'or'},
                {material:null,color:'orange',join:'or'},
                {material:'brush',color:'orange',join:'or'},
            ];
            assert.deepEqual(sortGoals(input), [
                {material:'brush',color:'orange'},
                {material:'brush',color:'blue',join:'or'},
                {material:'brush',color:'blue',join:'or'}, {material:'pastel',color:'red'},
                {material:null,color:'orange',join:'or'},
            ]);
            assert.deepEqual(sortGoals(sortGoals(input)), sortGoals(input));
            assert.deepEqual(goalGroups(sortGoals(input)).map(group=>group.length),[1,1,2,1]);
        });
    },
});
