import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, { async changed(t) {

    const { createEffectNoticeGroups } = await import('../../../src/game/effectNoticeGroups.js');
    await t.test('子イベントが揃うまで親の順序を保ち、親子の入力を変更しない', () => {
        const collector = createEffectNoticeGroups();
        const parent = { id: 1, timing: 'play', effects: [{ type: 'activateSpecialFaces' }, { type: 'activateSpecialFaces' }] };
        const next = { id: 2, timing: 'special', effects: [] }, before = structuredClone(parent);
        assert.deepEqual(collector.collect([parent, next]), []);
        const first = { id: 3, parentId: 1, effects: [{ type: 'changeFame', amount: 1 }] };
        assert.deepEqual(collector.collect([first]), []);
        const second = { id: 4, parentId: 1, effects: [] }, ready = collector.collect([second]);
        assert.deepEqual(ready.map(g => g.id), [1, 2]); assert.deepEqual(ready[0].children, [first, second]);
        assert.deepEqual(parent, before); assert.deepEqual(ready[1].children, []);
        assert.deepEqual(collector.collect([]), []);
    });
    await t.test('破棄後は未完成の親が次の通知を妨げない', () => {
        const collector = createEffectNoticeGroups(); collector.collect([{ id: 1, effects: [{ type: 'activateSpecialFaces' }] }]);
        collector.dispose(); assert.deepEqual(collector.collect([{ id: 2, effects: [] }]).map(g => g.id), [2]);
    });
} });
