import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('editor icon callbacks retain their index across mouse and keyboard input', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            await page.evaluate(async () => {
                const { goalIcons, effectIcons } = await import('./src/devtools/cardIcons.js');
                window.edited = [];
                const row = goalIcons([{ color: 'red', material: 'brush' }, { color: 'blue', material: 'pastel', join: 'or' }], i => edited.push(i));
                document.body.append(row, effectIcons([]));
            });
            assert.equal(await page.locator('[role="button"]').count(), 2);
            assert.match(await page.locator('.IconConnector').textContent(), /\|/);
            await page.locator('[role="button"]').first().click();
            await page.locator('[role="button"]').last().press('Enter');
            assert.deepEqual(await page.evaluate(() => edited), [0, 1]);
            assert.match(await page.locator('body').textContent(), /効果なし/);
        });
    },
});
