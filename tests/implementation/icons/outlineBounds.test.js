import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('measured alpha bounds match known geometry, ignore role in cache keys and reject empty drawings', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { measuredOutline } = await import('./src/icons/outlineBounds.js'); let draws = 0;
                const bounds = measuredOutline({ kind: 'fixture', role: 'main' }, ctx => { draws++; ctx.fillRect(10, 20, 30, 40); });
                const cached = measuredOutline({ kind: 'fixture', role: 'sub' }, () => { throw Error('cache was not reused'); });
                let emptyRejected = false;
                try { measuredOutline({ kind: 'empty-fixture' }, () => {}); } catch (error) { emptyRejected = /Empty icon outline/.test(error.message); }
                return { bounds, cached, draws, emptyRejected };
            });
            assert.deepEqual(result, { bounds: [10, 20, 40, 60], cached: [10, 20, 40, 60], draws: 1, emptyRejected: true });
        });
    },
});
