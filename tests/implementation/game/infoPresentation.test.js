import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['public/assets'],
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { bindText, refreshLocalized } = await import("../../../src/ui/localization.js");

        const { setLanguage, clearL10nCache } = await import("../../../../GameWorksOAK/src/lib/core/i18n.js");

        const { gameMessages } = await import("../../../src/game/gameMessages.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        await t.test('情報表示のリセット後も言語更新が続き、新しいゲームの名声と信用を読み上げる', async t => {
            const { root, document } = installDom(t);
            const values = new Map();
            globalThis.localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
            globalThis.matchMedia = () => ({ matches: true });
            t.after(clearL10nCache);
            const createElement = document.createElement;
            document.createElement = tag => {
                const node = createElement(tag);
                if (tag === 'canvas') node.getContext = () => ({});
                return node;
            };
            const { createInfoPresentation } = await loadOrchestrator(t, new URL('../../../src/game/infoPresentation.js', import.meta.url), {
                '../icons/laurel.js': { drawFameIcon() {} },
                './dayStartMotion.js': { createDayStartMotion() {} },
            });
            const info = createInfoPresentation({ logicalWidth: 500 }, root, {});
            const fame = root.querySelector('.InfoDay').children[1];
            const credit = root.querySelector('.InfoCreditRow');
            const menu = document.createElement('button');
            root.append(bindText(menu, () => gameMessages().start));
            const state = { day: 1, fame: 0, credit: 3, flyers: 0, orderCost: 3, progress: 0, phase: 'awaitingStart' };
            info.present(state);
            assert.equal(fame.getAttribute('aria-label'), '名声 0');
            assert.equal(credit.getAttribute('aria-label'), '信用 3');

            info.reset();
            setLanguage('en');
            refreshLocalized(root);
            assert.equal(menu.textContent, 'Start game');
            assert.equal(fame.getAttribute('aria-label'), '');
            assert.equal(credit.getAttribute('aria-label'), '');
            assert.equal(credit.getAttribute('aria-description'), '');

            info.present({ ...state, fame: 2 });
            assert.equal(fame.getAttribute('aria-label'), 'Fame: 2');
            assert.equal(credit.getAttribute('aria-label'), 'Credit: 3');
            setLanguage('ja');
            refreshLocalized(root);
            assert.equal(fame.getAttribute('aria-label'), '名声 2');
            assert.equal(credit.getAttribute('aria-label'), '信用 3');
        });
    },
});
