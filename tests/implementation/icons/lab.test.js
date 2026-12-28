import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('icon lab controls select real renderers, reject invalid quantities and retain the home callback', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            await page.evaluate(async () => {
                const { mountIconLab } = await import('./src/icons/lab.js'); window.homeCalls = 0;
                mountIconLab(document.body, () => homeCalls++);
            });
            await page.getByLabel('アイコンの種類').selectOption('use-1');
            await page.getByLabel('数量', { exact: true }).fill('0');
            assert.equal(await page.locator('.IconComparisons canvas').count(), 0);
            assert.match(await page.locator('output').textContent(), /1以上の整数/);
            await page.getByLabel('数量', { exact: true }).fill('2');
            assert.equal(await page.locator('.IconComparisons canvas').count(), 6);
            assert.deepEqual(await page.locator('.IconPreview').first().locator('canvas').evaluateAll(nodes => nodes.map(node => node.height)), [256, 96, 64]);
            await page.getByRole('button', { name: '入口へ戻る' }).click(); assert.equal(await page.evaluate(() => homeCalls), 1);
        });
    },
});
