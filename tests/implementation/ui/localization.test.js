import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { bindText, bindAttribute, refreshLocalized } = await import("../../../src/ui/localization.js");

        const { setLanguage, clearL10nCache } = await import("../../../../GameWorksOAK/src/lib/core/i18n.js");

        const { gameMessages } = await import("../../../src/game/gameMessages.js");

        await t.test('言語変更は同じ操作要素・選択・リスナーを保持し、動的な値も更新する', async t => {
            const { root } = installDom(t);
            const values = new Map();
            globalThis.localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
            t.after(() => { delete globalThis.localStorage; clearL10nCache(); });
            const button = document.createElement('button'), icon = document.createElement('span');
            const label = document.createElement('span');
            let selected = true, clicked = 0;
            button.append(icon, label); root.append(button);
            button.addEventListener('click', () => clicked++);
            bindText(label, () => gameMessages().diceList);
            bindAttribute(button, 'aria-label', () => selected ? gameMessages().closeDiceList : gameMessages().openDiceList);
            assert.equal(label.textContent, 'ダイスリスト');
            setLanguage('en'); refreshLocalized(root);
            assert.equal(label.textContent, 'Dice list');
            assert.equal(button.getAttribute('aria-label'), 'Close dice list');
            assert.equal(button.children[0], icon);
            selected = false; refreshLocalized(root);
            assert.equal(button.getAttribute('aria-label'), 'Open dice list');
            await button.click(); assert.equal(clicked, 1);
            button.remove(); setLanguage('ja'); refreshLocalized(root);
            assert.equal(label.textContent, 'Dice list', 'detached views are not retained or updated');
        });
    },
});
