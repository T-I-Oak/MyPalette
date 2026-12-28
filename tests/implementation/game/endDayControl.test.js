import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        // 他ソース・実行環境・協調先とのインタフェース。
        const { createEndDayControl } = await import("../../../src/game/endDayControl.js");

        await t.test('確認待ち・キャンセル・二重応答・実行可否の再確認・破棄', () => {
            let allowed = true, reason = 'canReroll', answer, count = 0, closed = 0;
            const control = createEndDayControl({ canEndDay: () => allowed, reason: () => reason,
                confirm: (message, callback) => { assert.equal(message, reason); answer = callback; return () => closed++; },
                execute: () => count++ });
            control.request(); control.request(); assert.equal(count, 0);
            answer(false); assert.equal(count, 0);
            control.request(); answer(true); answer(true); assert.equal(count, 1);
            allowed = false; control.request(); assert.equal(count, 1);
            allowed = true; control.request(); allowed = false; answer(true); assert.equal(count, 1);
            allowed = true; reason = null; control.request(); assert.equal(count, 2);
            reason = 'canReroll'; control.request(); const late = answer; control.dispose(); late(true);
            control.request(); assert.equal(count, 2); assert.equal(closed, 1);
        });


},
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { endDayConfirmationReason } = await import("../../../src/game/endDayControl.js");

        await t.test('達成可能、リロール、着手時効果の優先順と境界条件', () => {
            for (const count of [0, 1, 2, 4]) for (const field of [false, true])
                for (const hand of [false, true]) for (const effect of [false, true])
                    for (const rerolls of [0, 1, 2]) for (const unused of [false, true]) {
                        const card = achievable => ({ step: 0, goals: [{ color: achievable ? 'red' : 'blue' }], playEffects: effect ? [{}] : [] });
                        const game = { state: { hand: Array.from({ length: count }, () => card(hand)),
                            field: [card(field), { step: 3 }], rerolls,
                            dice: [{ current: 0, used: !unused, faces: [{ color: 'red', material: 'brush' }] }] }, step: card => card };
                        const expected = unused && (field || count > 1 && hand) ? 'achievable' :
                            rerolls > 0 && unused ? 'canReroll' : count > 1 && effect ? 'hasPlayEffects' : null;
                        assert.equal(endDayConfirmationReason(game), expected);
                    }
        });

        await t.test('ダイスなし・完成済み・現在ステップのみを判定する', () => {
            const game = { state: { hand: [{ step: 0, goals: [{ color: 'red' }], playEffects: [] }],
                field: [{ step: 3 }], dice: [], rerolls: 2 }, step: card => card };
            assert.equal(endDayConfirmationReason(game), null);
        });
    }
});
