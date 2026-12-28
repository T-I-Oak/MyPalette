import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { diceEffectSelectionFixture } = await import('../../../../scripts/lib/diceEffectSelectionFixture.cjs');
        await t.test('review fixture preserves its controls and does not edit saved cards', async () => {
            const file = new URL('../../../../public/data/cards.json', import.meta.url);
            const before = await readFile(file, 'utf8');
            const html = diceEffectSelectionFixture();
            for (const marker of ["id=\"effect\"","id=\"timing\"","id=\"prepare\"","changeSpecialFace"]) assert.ok(html.includes(marker), marker);
            assert.equal((html.match(/<script type="module">/g) ?? []).length, 1);
            assert.equal((html.match(/<\/script>/g) ?? []).length, 1);
            assert.equal(await readFile(file, 'utf8'), before);
        });
    },
});
