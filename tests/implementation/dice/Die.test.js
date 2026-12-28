import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        // 他ソース・実行環境・協調先とのインタフェース。
        const { Die } = await import("../../../src/dice/Die.js");

        const faces = Array.from({ length: 6 }, () => ({ color: 'yellow', material: 'brush' }));

        await t.test('面はコピーして保持し、確定結果は面変更に追従する', () => {
            const die = new Die({ id: 'a', faces });
            faces[0].color = 'red';
            assert.equal(die.faces[0].color, 'yellow');
            die.begin();
            assert.equal(die.result, null);
            const pending = die.pending;
            die.settle(2);
            die.setFace(2, { special: 'fame1' });
            assert.deepEqual(die.result.face, { special: 'fame1' });
            return pending.then(result => assert.equal(result.index, 2));
        });

        await t.test('ロール中の再操作は禁止し、破棄は待機中の結果を中止で解決する', async () => {
            const die = new Die({ id: 'a', faces });
            die.begin();
            const pending = die.pending;
            assert.throws(() => die.begin(), /rolling/);
            assert.throws(() => die.setFace(0, { special: 'draw1' }), /rolling/);
            die.dispose();
            assert.deepEqual(await pending, { id: 'a', status: 'cancelled' });
            assert.equal(die.state, 'disposed');
            assert.throws(() => die.prepare(), /disposed/);
        });
    },
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { Die } = await import("../../../src/dice/Die.js");

        const faces = Array.from({ length: 6 }, () => ({ color: 'yellow', material: 'brush' }));

        await t.test('6面、色、画材、特殊面、所持期間を検証する', () => {
            assert.throws(() => new Die({ id: 'a', faces: [] }));
            assert.throws(() => new Die({ id: 'a', faces, lifetime: 'invalid' }));
            const die = new Die({ id: 'b', faces });
            assert.throws(() => die.setFace(6, { special: 'fame1' }));
            assert.throws(() => die.setFace(0, { special: 'unknown' }));
            assert.throws(() => die.setFace(0, { color: 'pink', material: 'brush' }));
            die.setConsumed(true);
            assert.throws(() => die.begin(), /consumed/);
            die.setConsumed(false);
            die.begin(); die.settle(0);
            die.prepare();
            assert.equal(die.result, null);
            assert.equal(die.state, 'ready');
        });
    },
});
