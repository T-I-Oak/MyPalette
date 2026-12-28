import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { diceAcquisitionReviewFixture } = await import('../../../../scripts/lib/diceAcquisitionReviewFixture.cjs');
        await t.test('review fixture preserves its controls and does not edit saved cards', async () => {
            const file = new URL('../../../../public/data/cards.json', import.meta.url);
            const before = await readFile(file, 'utf8');
            const html = diceAcquisitionReviewFixture();
            for (const marker of ["prepare.id='prepare-acquisition'","mode.value==='allTypes'","gainMaterialDice"]) assert.ok(html.includes(marker), marker);
            assert.equal((html.match(/<script type="module">/g) ?? []).length, 1);
            assert.equal((html.match(/<\/script>/g) ?? []).length, 1);
            assert.equal(await readFile(file, 'utf8'), before);
        });
    },
});
