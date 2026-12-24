import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cardMessages } from '../../../src/game/cardMessages.js';
import { setLanguage, clearL10nCache } from '../../../../GameWorksOAK/src/lib/core/i18n.js';

test('全カード効果の日英説明に未解決の値や英語への日本語混入がない', async t => {
    const values = new Map();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => values.get(key), setItem: (key, value) => values.set(key, value),
    } });
    t.after(() => { clearL10nCache(); if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; });
    clearL10nCache();
    const data = JSON.parse(await readFile(new URL('../../../public/data/cards.json', import.meta.url), 'utf8'));
    for (const lang of ['ja', 'en']) {
        setLanguage(lang);
        for (const card of data.cards) {
            for (const step of card.steps) for (const effect of [...step.playEffects, ...step.achievementEffects]) {
                const description = cardMessages().describeEffect(effect);
                assert.ok(description.length); assert.doesNotMatch(description, /undefined|\{\w+\}/);
                if (lang === 'en') assert.doesNotMatch(description, /[ぁ-んァ-ヶ一-龠]/);
            }
        }
    }
});
