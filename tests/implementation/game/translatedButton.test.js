import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import('../../helpers/dom.js');
        const { translatedButton } = await import('../../../src/game/translatedButton.js');
        const { setLanguage, clearL10nCache } = await import('../../../../GameWorksOAK/src/lib/core/i18n.js');
        const { refreshLocalized } = await import('../../../src/ui/localization.js');
        await t.test('button keeps its action and identity while shared language changes its label', async t => {
            const { root } = installDom(t); t.after(clearL10nCache);
            const values = new Map();
            globalThis.localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
            let calls = 0; const button = translatedButton('galleryReturn', () => calls++); root.append(button);
            assert.equal(button.type, 'button'); assert.equal(button.tabIndex, -1);
            const before = button.textContent; setLanguage('en'); refreshLocalized(root);
            assert.notEqual(button.textContent, before); await button.click(); assert.equal(calls, 1);
        });
    },
});
