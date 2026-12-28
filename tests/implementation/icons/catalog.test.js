import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { ICON_EFFECTS } = await import('../../../src/icons/catalog.js');
        const { EFFECTS } = await import('../../../src/effectCatalog.js');
        await t.test('icon catalog uses the same effect definitions as the game without a second list', () => {
            assert.equal(ICON_EFFECTS, EFFECTS);
            assert.ok(ICON_EFFECTS.length > 0);
            assert.equal(new Set(ICON_EFFECTS.map(effect => effect.type)).size, ICON_EFFECTS.length);
        });
    },
});
