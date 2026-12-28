import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { initializeAppVersion } = await import("../../../src/version.js");

        const { loadCardAlignment, saveCardAlignment, onCardAlignmentChange } = await import("../../../src/game/cardAlignmentPreferences.js");

        await t.test('整列は初期オフ、書き込み失敗時も同一タブへ通知し、他の保存値を保持する', t => {
            installDom(t); initializeAppVersion();
            let raw = JSON.stringify({ playRecords: { keep: true }, 'ui.diceList': { keep: true } }), fail = false;
            globalThis.localStorage = { getItem: () => raw, setItem: (_key, value) => {
                if (fail) throw new Error('quota'); raw = value;
            } };
            assert.equal(loadCardAlignment(), false);
            const changes = [], off = onCardAlignmentChange(value => changes.push(value)); t.after(off);
            saveCardAlignment(true);
            assert.equal(loadCardAlignment(), true); assert.deepEqual(changes, [true]);
            fail = true; saveCardAlignment(false);
            assert.equal(loadCardAlignment(), false); assert.deepEqual(changes, [true, false]);
            assert.equal(JSON.parse(raw)['ui.cardAlignment'].d, true);
            fail = false; off(); saveCardAlignment(false);
            assert.deepEqual(changes, [true, false]); assert.equal(loadCardAlignment(), false);
            assert.equal(JSON.parse(raw)['ui.cardAlignment'].d, false);
            assert.deepEqual(JSON.parse(raw).playRecords, { keep: true });
            assert.deepEqual(JSON.parse(raw)['ui.diceList'], { keep: true });
        });
    },
});
