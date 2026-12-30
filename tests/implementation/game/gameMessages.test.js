import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { gameMessageResources, gameMessages } = await import("../../../src/game/gameMessages.js");

        const { setLanguage, clearL10nCache } = await import("../../../../GameWorksOAK/src/lib/core/i18n.js");

        await t.test('ゲーム文言の日英リソースと設定表示を充足する', t => {
            const values = new Map();
            const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
            Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
                getItem: key => values.get(key), setItem: (key, value) => values.set(key, value),
            } });
            t.after(() => { clearL10nCache(); if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; });
            clearL10nCache();
            for (const resource of Object.values(gameMessageResources)) {
                assert.equal(typeof resource['lang-store'].ja, 'string');
                assert.equal(typeof resource['lang-store'].en, 'string');
            }
            for (const lang of ['ja', 'en']) {
                setLanguage(lang);
                assert.equal(gameMessages().settings, lang === 'ja' ? '設定' : 'Settings');
            }
        });
    },
    async changed(t) {
        const { gameMessageResources } = await import("../../../src/game/gameMessages.js");

        await t.test('all journal sentences end with language-specific punctuation', () => {
            for (const key of ['journalOpen', 'journalClose', 'journalRequest', 'journalProgress1', 'journalProgress2',
                'journalRetreat0', 'journalRetreat1', 'journalShip', 'journalCredit', 'journalDecline']) {
                assert.ok(gameMessageResources[key]['lang-store'].ja.endsWith('。'), key);
                assert.ok(gameMessageResources[key]['lang-store'].en.endsWith('.'), key);
            }
        });
    },
});
