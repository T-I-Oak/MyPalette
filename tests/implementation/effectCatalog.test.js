import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/effectCatalog.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        await t.test('固定コードと特殊面の効果定義・補色・表示ラベルの対応', async () => {
            const { MATERIALS, COLORS, COLOR_PAIR_COLORS, SPECIAL_FACES, SPECIAL_FACE_EFFECTS, EFFECTS, displayLabel } = await import(source.href);
            assert.equal(new Set(MATERIALS).size, 3); assert.equal(new Set(COLORS).size, 6);
            assert.deepEqual(Object.keys(SPECIAL_FACE_EFFECTS).sort(), [...SPECIAL_FACES].sort());
            const types = new Set(EFFECTS.map(effect => effect.type)); assert.equal(types.size, EFFECTS.length);
            for (const face of SPECIAL_FACES) assert.ok(types.has(SPECIAL_FACE_EFFECTS[face].type));
            for (const pair of Object.values(COLOR_PAIR_COLORS)) { assert.equal(new Set(pair).size, 2); assert.ok(pair.every(color => COLORS.includes(color))); }
            for (const effect of EFFECTS) { assert.ok(effect.label); assert.equal(new Set(effect.fields.map(f => f.name)).size, effect.fields.length); }
            assert.equal(displayLabel('brush'), '絵筆'); assert.equal(displayLabel('unknown'), 'unknown'); assert.equal(displayLabel(3), '3');
        });
    }
});
