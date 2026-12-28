import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { goalGroups } = await import('../../src/goalGroups.js');

        await t.test('OR starts a group, AND preserves order and references without mutating goals', () => {
            assert.deepEqual(goalGroups([]), []);
            const goals = [{ color: 'red', material: null, join: 'or' }, { color: null, material: 'brush' },
                { color: 'blue', material: null, join: 'or' }, { color: 'green', material: null, join: 'or' }];
            const original = structuredClone(goals);
            assert.deepEqual(goalGroups(goals), [[goals[0], goals[1]], [goals[2]], [goals[3]]]);
            assert.equal(goalGroups(goals)[0][0], goals[0]); assert.deepEqual(goals, original);
        });
    },
});
