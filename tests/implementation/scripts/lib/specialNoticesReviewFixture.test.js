import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { createSpecialNoticeCases } = await import('../../../../scripts/lib/specialNoticesReviewFixture.js');

        await t.test('catalog fixture includes aggregation, used exclusions and independent case data', () => {
            const cases = createSpecialNoticeCases();
            assert.equal(cases.length, 90);
            assert.equal(new Set(cases.map(item => item.id)).size, 90);
            assert.deepEqual(cases.find(item => item.id === 'used-excluded').expected, [{ type: 'changeFame', amount: 2 }]);
            assert.deepEqual(cases.find(item => item.id === 'no-target').expected, []);
            assert.equal(cases.find(item => item.id === 'all-varied').faces.length, 55);
            cases[0].faces.pop(); cases[0].expected[0].amount = -99;
            assert.equal(createSpecialNoticeCases()[0].faces.length, 1);
            assert.deepEqual(createSpecialNoticeCases()[0].expected, [{ type: 'changeFame', amount: 1 }]);
        });
    },
});
