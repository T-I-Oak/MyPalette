import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src/cardData.js'],
    async always(t) {
        await t.test('公開するカード設定を正式な読込APIが受理し、作品名を重複保存しない', async () => {
            const { readDocument } = await import('../../../../src/cardData.js');
            const text = await readFile(new URL('../../../../public/data/cards.json', import.meta.url), 'utf8');
            const document = readDocument(text);
            assert.equal(document.cards.length, 45);
            assert.ok(JSON.parse(text).cards.every(card => !Object.hasOwn(card, 'name')));
        });
    },
});
