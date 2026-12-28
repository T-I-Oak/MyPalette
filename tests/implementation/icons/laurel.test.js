import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('fame glyphs preserve signs and total-mode zero while laurel paints visible leaves', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { drawFameIcon } = await import('./src/icons/laurel.js');
                const canvas = document.createElement('canvas'); canvas.width = canvas.height = 100;
                const ctx = canvas.getContext('2d'); drawFameIcon(ctx, -2);
                const pixels = ctx.getImageData(0, 0, 100, 100).data; let green = 0, red = 0;
                for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 128) {
                    if (pixels[i + 1] > pixels[i] && pixels[i + 1] > pixels[i + 2]) green++;
                    if (pixels[i] > pixels[i + 1] * 1.5) red++;
                }
                const rejected = [0, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1].map(value => {
                    try { drawFameIcon(ctx, value); return false; } catch { return true; }
                });
                drawFameIcon(ctx, 0, { total: true });
                return { green, red, rejected };
            });
            assert.ok(result.green > 100); assert.ok(result.red > 20); assert.deepEqual(result.rejected, [true, true, true, true]);
        });
    },
});
