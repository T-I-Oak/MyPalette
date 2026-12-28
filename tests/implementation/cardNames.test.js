import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['public/data/cards.json'],
    async changed(t) {
        await t.test('作品名の定義と日本語名の取得はソース内で完結する', async () => {
            const { cardNameResources, japaneseCardName } = await import('../../src/cardNames.js');
            assert.equal(Object.keys(cardNameResources).length, 45);
            for (const resource of Object.values(cardNameResources)) for (const language of ['ja', 'en'])
                assert.ok(typeof resource['lang-store'][language] === 'string' && resource['lang-store'][language].trim());
            assert.equal(japaneseCardName('A01'), cardNameResources.A01['lang-store'].ja);
        });
    },
    async always(t) {
        await t.test('公開カードIDと翻訳基盤の言語切替に対応する', async t => {
            const { cardName, cardNameResources } = await import('../../src/cardNames.js');
            const { setLanguage, clearL10nCache } = await import('../../../GameWorksOAK/src/lib/core/i18n.js');
            const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), values = new Map();
            Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) } });
            t.after(() => { clearL10nCache(); if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; });
            clearL10nCache();
            const data = JSON.parse(await readFile(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));
            assert.deepEqual(Object.keys(cardNameResources).sort(), data.cards.map(card => card.id).sort());
            for (const language of ['ja', 'en']) { setLanguage(language); assert.equal(cardName('A01'), cardNameResources.A01['lang-store'][language]); }
        });
    },
});
