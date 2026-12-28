import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('material silhouettes have independent identifying pixels and lifetime changes only their fill convention', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { materialSymbol } = await import('./src/icons/symbols.js');
                const draw = (kind, lifetime) => {
                    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 100;
                    const ctx = canvas.getContext('2d'); materialSymbol(ctx, kind, null, lifetime); return ctx;
                };
                const shapes = ['brush', 'pastel', 'airbrush'].map(kind => {
                    const ctx = draw(kind, 'permanent');
                    return [[50, 10], [90, 20], [8, 35]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] > 128);
                });
                return { shapes, permanent: [...draw('brush', 'permanent').getImageData(50, 50, 1, 1).data],
                    temporary: [...draw('brush', 'temporary').getImageData(50, 50, 1, 1).data] };
            });
            assert.deepEqual(result.shapes, [[true, false, false], [false, true, false], [false, false, true]]);
            assert.deepEqual(result.permanent, [57, 75, 71, 255]); assert.deepEqual(result.temporary, [255, 255, 255, 255]);
        });
    },
});
