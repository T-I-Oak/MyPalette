import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('condition icons expose translated accessible names and counts paint nonempty glyphs', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { conditionCanvas, countCanvas } = await import('./src/dice/searchIcons.js');
                const condition = conditionCanvas({ color: 'red', material: 'brush' }, 128), count = countCanvas(12);
                return { role: condition.getAttribute('role'), label: condition.getAttribute('aria-label'), height: condition.height,
                    count: [count.width, count.height, count.getAttribute('aria-hidden')],
                    countPainted: count.getContext('2d').getImageData(0, 0, count.width, count.height).data.some((v, i) => i % 4 === 3 && v > 0) };
            });
            assert.equal(result.role, 'img'); assert.equal(result.label, '絵筆・赤'); assert.equal(result.height, 128);
            assert.deepEqual(result.count, [96, 80, 'true']); assert.equal(result.countPainted, true);
        });
    },
});
