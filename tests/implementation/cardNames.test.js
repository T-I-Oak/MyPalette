import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cardName, cardNameResources, japaneseCardName } from '../../src/cardNames.js';
import { setLanguage, clearL10nCache } from '../../../GameWorksOAK/src/lib/core/i18n.js';

test('カード45件の日英名を充足し、保存データにカード名を重複保持しない', async t => {
    const values = new Map();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => values.get(key), setItem: (key, value) => values.set(key, value),
    } });
    t.after(() => { clearL10nCache(); if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; });
    clearL10nCache();
    const data = JSON.parse(await readFile(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));
    assert.equal(data.cards.length, 45);
    assert.deepEqual(Object.keys(cardNameResources).sort(), data.cards.map(card => card.id).sort());
    for (const resource of Object.values(cardNameResources)) {
        assert.equal(typeof resource['lang-store'].ja, 'string');
        assert.equal(typeof resource['lang-store'].en, 'string');
    }
    for (const lang of ['ja', 'en']) {
        setLanguage(lang);
        for (const card of data.cards) {
            assert.equal(Object.hasOwn(card, 'name'), false);
            assert.equal(japaneseCardName(card.id), cardNameResources[card.id]['lang-store'].ja);
            assert.equal(cardName(card.id), cardNameResources[card.id]['lang-store'][lang]);
            if (lang === 'en') assert.doesNotMatch(cardName(card.id), /[ぁ-んァ-ヶ一-龠]/);
        }
    }
});
