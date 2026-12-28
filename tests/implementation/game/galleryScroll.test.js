import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('gallery arrows use actual viewport width and disposal removes their callbacks and controls', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            await page.evaluate(async () => {
                const { createGalleryScroll } = await import('./src/game/galleryScroll.js');
                window.viewport = document.createElement('div'); viewport.style.cssText = 'width:300px;height:100px;overflow:auto';
                const content = document.createElement('div'); content.style.cssText = 'width:1200px;height:80px';
                viewport.append(content); document.body.append(viewport);
                window.scrolling = createGalleryScroll(viewport, content); document.body.append(scrolling.controls);
                window.oldArrow = scrolling.controls.querySelector('button:last-child');
            });
            await page.locator('.GalleryScrollControls button').last().click();
            assert.equal(await page.evaluate(() => viewport.scrollLeft), 240);
            await page.locator('.GalleryScrollControls button').first().click();
            assert.equal(await page.evaluate(() => viewport.scrollLeft), 0);
            await page.evaluate(() => { scrolling.dispose(); oldArrow.click(); });
            assert.equal(await page.locator('.GalleryScrollControls').count(), 0); assert.equal(await page.evaluate(() => viewport.scrollLeft), 0);
        });
    },
});
