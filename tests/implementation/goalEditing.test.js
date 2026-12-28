import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/goalEditing.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        const { removeGoal } = await import(source.href);
        await t.test('先頭・中間・末尾の削除は残るOR境界だけを補正する', () => {
            const a = () => [{ id: 'a' }, { id: 'b', join: 'or' }, { id: 'c' }];
            const middle = a(); removeGoal(middle, 1); assert.deepEqual(middle, [{ id: 'a' }, { id: 'c', join: 'or' }]);
            const first = a(); removeGoal(first, 0); assert.deepEqual(first, [{ id: 'b' }, { id: 'c' }]);
            const last = a(); removeGoal(last, 2); assert.deepEqual(last, [{ id: 'a' }, { id: 'b', join: 'or' }]);
            const only = [{ id: 'a' }]; removeGoal(only, 0); assert.deepEqual(only, []);
        });
    }
});
