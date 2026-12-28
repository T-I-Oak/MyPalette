import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        // 他ソース・実行環境・協調先とのインタフェース。
        const { effectDescriptionParts, effectDescriptionResources } = await import("../../../src/game/effectDescriptions.js");

        const { EFFECTS, SPECIAL_FACES, SPECIAL_FACE_EFFECTS } = await import("../../../src/effectCatalog.js");

        const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url)));

        await t.test('all effect descriptions support both languages, omit quantities and reuse special face definitions', () => {
            for (const language of ['ja', 'en']) {
                const resources = Object.fromEntries(Object.entries(effectDescriptionResources).map(([key, value]) => [key, value['lang-store'][language]]));
                for (const definition of EFFECTS) {
                    const effect = Object.fromEntries([['type', definition.type], ...definition.fields.map(field => [field.name, field.options ? field.options[0] : 29])]);
                    const parts = effectDescriptionParts(effect, resources, String);
                    assert.ok(parts.length); assert.ok(!parts.join('').includes('29'));
                }
                for (const face of SPECIAL_FACES) {
                    const parts = effectDescriptionParts({ type: 'changeSpecialFace', face }, resources, String);
                    const embedded = parts.find(part => typeof part !== 'string').effect;
                    assert.deepEqual(embedded, SPECIAL_FACE_EFFECTS[face]);
                    assert.ok(effectDescriptionParts(embedded, resources, String).length);
                }
                assert.notDeepEqual(effectDescriptionParts({ type: 'changeFame', amount: 2 }, resources, String),
                    effectDescriptionParts({ type: 'changeFame', amount: -2 }, resources, String));
            }
        });

        {
const { effectDescriptionParts, effectDescriptionResources } = await import("../../../src/game/effectDescriptions.js");

const { COLORS, COLOR_PAIRS, MATERIALS, displayLabel } = await import("../../../src/effectCatalog.js");

const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url)));

await t.test('approved Japanese wording covers every lifetime, pair, material, color and step without quantities', () => {
            const text = Object.fromEntries(Object.entries(effectDescriptionResources).map(([key, value]) => [key, value['lang-store'].ja]));
            const describe = effect => effectDescriptionParts(effect, text, displayLabel).join('');
            for (const lifetime of ['permanent', 'temporary']) {
                assert.equal(describe({ type: 'gainNormalDice', lifetime, count: 9 }), `${displayLabel(lifetime)}ダイスを3個の候補から選んで獲得する。`);
                for (const colors of COLOR_PAIRS) assert.equal(describe({ type: 'gainColorDice', colors, lifetime, count: 9 }), `${displayLabel(colors)}の${displayLabel(lifetime)}ダイスを獲得する。`);
                for (const material of MATERIALS) assert.equal(describe({ type: 'gainMaterialDice', material, lifetime, count: 9 }), `${displayLabel(material)}の${displayLabel(lifetime)}ダイスを獲得する。`);
            }
            for (const color of COLORS) assert.equal(describe({ type: 'changeColor', color }), `未使用ダイスを選択し、現在の面の色を${displayLabel(color)}に変更する。`);
            for (const material of MATERIALS) assert.equal(describe({ type: 'changeMaterial', material }), `未使用ダイスを選択し、現在の面の画材を${displayLabel(material)}に変更する。`);
            for (const step of [0, 1, 2]) assert.equal(describe({ type: 'changeCardStep', step }), `手札のカードを選択し、ステップを${step}に変更する。`);
        });
        }
    },
});
