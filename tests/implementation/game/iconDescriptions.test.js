import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { describeNormalFace, iconDescriptionResources } = await import("../../../src/game/iconDescriptions.js");

        await t.test('normal face descriptions identify materials and colors without prescribing their use', () => {
            for (const language of ['ja', 'en']) {
                const resolve = value => value['lang-store'] ? value['lang-store'][language]
                    : Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, resolve(entry)]));
                const text = resolve(iconDescriptionResources);
                const material = language === 'ja' ? '絵筆' : 'Brush';
                assert.equal(describeNormalFace({ material: 'brush' }, text, () => material),
                    language === 'ja' ? 'いずれかの色の絵筆。' : 'Brush of any color.');
                assert.equal(describeNormalFace({ color: 'yellow' }, text, () => material),
                    language === 'ja' ? 'いずれかの黄色の画材。' : 'Any yellow painting material.');
                assert.equal(describeNormalFace({ material: 'brush', color: 'yellow' }, text, () => material),
                    language === 'ja' ? '黄色の絵筆。' : 'yellow Brush.');
                for (const color of Object.keys(text.colors)) {
                    assert.ok(!describeNormalFace({ material: 'brush', color }, text, () => material).includes('undefined'));
                }
            }
        });
    },
});
