import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { ICON_REVIEW_CASES } = await import('../../../src/icons/reviewCases.js');
        const { EFFECTS } = await import('../../../src/effectCatalog.js');
        const { effectIconPlan, goalIconPlan } = await import('../../../src/icons/iconPlan.js');
        await t.test('review IDs are unique and every current effect and goal case produces a valid plan', () => {
            assert.equal(new Set(ICON_REVIEW_CASES.map(item => item.id)).size, ICON_REVIEW_CASES.length);
            for (const definition of EFFECTS) assert.ok(ICON_REVIEW_CASES.some(item => item.effect?.type === definition.type), definition.type);
            for (const item of ICON_REVIEW_CASES) {
                assert.equal(typeof item.label, 'string'); assert.ok(item.label.length > 0);
                if (item.effect) assert.ok(effectIconPlan(item.effect).nodes.length > 0, item.id);
                if (item.condition) assert.ok(goalIconPlan(item.condition).nodes.length > 0, item.id);
            }
        });
    },
});
