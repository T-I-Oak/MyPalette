import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { findMatchingFaces } = await import('../../../src/dice/faceConditions.js');
        const { COLORS, MATERIALS } = await import('../../../src/effectCatalog.js');
        await t.test('current catalog colors and materials are accepted together without dropping duplicate faces', () => {
            for (const color of COLORS) for (const material of MATERIALS) {
                const face = { color, material };
                assert.deepEqual(findMatchingFaces([face, { ...face }, { special: 'fame1' }], { color, material }), [0, 1]);
            }
        });
    },
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { findMatchingFaces } = await import("../../../src/dice/faceConditions.js");

        const faces=[{material:'brush',color:'orange'},{material:'brush',color:'orange'},
            {material:'brush',color:'green'},{material:'pastel',color:'orange'},
            {material:'airbrush',color:'blue'},{special:'fame1'}];

        await t.test('画材・色・同じ面の画材＋色を別々に数え、重複面を残す',()=>{
            assert.deepEqual(findMatchingFaces(faces,{material:'brush'}),[0,1,2]);
            assert.deepEqual(findMatchingFaces(faces,{color:'orange'}),[0,1,3]);
            assert.deepEqual(findMatchingFaces(faces,{material:'brush',color:'orange'}),[0,1]);
            assert.deepEqual(findMatchingFaces(faces,{material:'pastel',color:'green'}),[]);
        });

        await t.test('空条件・未知の画材や色・範囲外の検索キーは拒否する',()=>{
            for(const condition of [{},{material:'pen'},{color:'pink'},{special:'fame1'},{material:undefined}])
                assert.throws(()=>findMatchingFaces(faces,condition));
        });
    },
});
