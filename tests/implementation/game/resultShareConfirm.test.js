import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('confirmation blocks background and keys, opens X only on explicit click and restores prior inert states', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            await page.evaluate(async () => {
                const { showResultShareConfirm } = await import('./src/game/resultShareConfirm.js');
                window.opened = []; window.open = (...args) => { opened.push(args); return null; };
                const background = document.createElement('main'); background.id = 'background'; document.body.append(background);
                window.confirmation = showResultShareConfirm('test & 日本語');
            });
            assert.equal(await page.locator('#background').evaluate(node => node.inert), true);
            for (const key of ['Escape', 'Tab', 'Enter']) await page.keyboard.press(key);
            assert.equal(await page.locator('.ResultShareConfirm').count(), 1);
            assert.equal(await page.evaluate(() => opened.length), 0);
            await page.locator('.ResultShareConfirm button').first().click();
            const opened = await page.evaluate(() => opened);
            assert.equal(new URL(opened[0][0]).searchParams.get('text'), 'test & 日本語');
            assert.deepEqual(opened[0].slice(1), ['_blank', 'noopener,noreferrer']);
            assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
            assert.equal(await page.locator('#background').evaluate(node => node.inert), false);
            await page.evaluate(() => { confirmation.dispose(); confirmation.dispose(); });
        });
    },
});
