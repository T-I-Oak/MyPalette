import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { DiceAcquisitionState } = await import("../../../src/game/diceAcquisitionState.js");

        await t.test('自動表示は同一効果の連続候補で維持し、最後に閉じる', () => {
            const s = new DiceAcquisitionState(), group = {};
            const first = { acquisition: group }, second = { acquisition: group };
            assert.equal(s.update(first, false), 'open');
            assert.equal(s.update(first, true), null);
            assert.equal(s.update(second, true), null);
            assert.equal(s.update(null, true), 'close');
            assert.equal(s.update(null, false), null);
        });

        await t.test('一時閉鎖で候補を失わず、再描画で開き直さない', () => {
            const s = new DiceAcquisitionState(), request = { acquisition: {} };
            s.update(request, false);
            assert.equal(s.update(request, false), null);
            assert.equal(s.request, request);
            assert.equal(s.update(null, false), null);
        });

        await t.test('元から開いている窓と手動で開き直した窓は残す', () => {
            for (const alreadyOpen of [false, true]) {
                const s = new DiceAcquisitionState();
                s.update({ acquisition: {} }, alreadyOpen);
                if (!alreadyOpen) s.manualOpen();
                assert.equal(s.update(null, true), null);
            }
        });

        await t.test('独立した次の効果では開閉の所有を判定し直す', () => {
            const s = new DiceAcquisitionState();
            s.update({ acquisition: {} }, false);
            assert.equal(s.update({ acquisition: {} }, true), 'reopen');
            assert.equal(s.update(null, true), 'close');
            s.reset(); assert.equal(s.request, null);
        });
    },
});
