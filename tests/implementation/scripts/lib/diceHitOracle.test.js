import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('independent raster oracle follows transparent pixels through CSS rotation', async t => {
            const { openSourcePage } = await import('../../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { createResultOracle } = await import('/MyPalette/scripts/lib/diceHitOracle.js');
                const canvas = document.createElement('canvas'); canvas.width = canvas.height = 4;
                canvas.getContext('2d').fillRect(0, 0, 2, 4);
                const image = new Image(); image.src = canvas.toDataURL(); await image.decode();
                image.style.cssText = 'position:absolute;left:100px;top:100px;width:100px;height:100px';
                document.body.append(image);
                const visual = { image, result: image };
                const plain = createResultOracle(visual);
                const before = [plain(110, 150), plain(190, 150), plain(99, 150)];
                image.style.transform = 'rotate(90deg)';
                const rotated = createResultOracle(visual);
                const after = [rotated(150, 110), rotated(150, 190), rotated(150, 99)];
                image.classList.add('state-special');
                visual.framePath = { isPointInFill: point => point.x > 60, isPointInStroke: () => false };
                const special = createResultOracle(visual);
                return { before, after, frame: special(150, 190) };
            });
            assert.deepEqual(result, { before: [true, false, false], after: [true, false, false], frame: true });
        });
    },
});
