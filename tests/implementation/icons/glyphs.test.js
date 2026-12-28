import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { measureGlyphText } = await import('../../../src/icons/glyphs.js');
        await t.test('glyph widths, inter-character spacing and scaling have fixed independent expectations', () => {
            assert.equal(measureGlyphText('1', 50), 26); assert.equal(measureGlyphText('10', 50), 64);
            assert.equal(measureGlyphText('−10', 25), 52); assert.equal(measureGlyphText('→', 50), 46);
        });
    },
    async always(t, context) {
        await t.test('actual glyph pixels distinguish a ring, upright digit and plus/minus signs', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const pixels = await page.evaluate(async () => {
                const { drawGlyphText } = await import('./src/icons/glyphs.js');
                const cases = [['0', [[50, 50], [38, 50]]], ['1', [[51, 45], [40, 50]]],
                    ['+', [[50, 38], [40, 50]]], ['−', [[50, 50], [50, 35]]]];
                return cases.map(([value, points]) => {
                    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 100;
                    const ctx = canvas.getContext('2d'); drawGlyphText(ctx, value, 50, 50, 50, '#000');
                    return points.map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] > 128);
                });
            });
            assert.deepEqual(pixels, [[false, true], [true, false], [true, true], [true, false]]);
        });
    },
});
