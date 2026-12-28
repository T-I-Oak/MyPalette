import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('face canvases distinguish lifetime backgrounds while special result icons keep transparent margins', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { faceCanvas, specialIconCanvas } = await import('./src/dice/icons.js');
                const read = canvas => [...canvas.getContext('2d').getImageData(0, 0, 1, 1).data];
                return { permanent: read(faceCanvas({ color: 'red', material: 'brush' }, 'permanent', 100)),
                    temporary: read(faceCanvas({ color: 'red', material: 'brush' }, 'temporary', 100)),
                    special: read(specialIconCanvas('fame1', 100)) };
            });
            assert.deepEqual(result, { permanent: [255, 250, 240, 255], temporary: [152, 213, 237, 255], special: [0, 0, 0, 0] });
        });
    },
});
