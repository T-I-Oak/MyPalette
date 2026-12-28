import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/initialCards.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        await t.test('初期45作品は画材・色の定義された語彙を持ち、行の欠落や型違いがない', async () => {
            const { INITIAL_CARDS } = await import(source.href);
            assert.equal(INITIAL_CARDS.length, 45);
            for (const row of INITIAL_CARDS) {
                assert.equal(row.length, 2); assert.ok(row.every(value => typeof value === 'string' && value.length > 0));
                assert.equal(row[0].replace(/絵筆|パステル|エアブラシ|\s/g, ''), '');
                assert.equal(row[1].replace(/[橙黄緑青紫赤\s]/g, ''), '');
            }
        });
    }
});
