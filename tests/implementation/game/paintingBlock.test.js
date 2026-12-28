import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        await t.test('block keeps caller content and connects its heading to shared localization', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { paintingBlock } = await import('./src/game/paintingBlock.js');
                const content = document.createElement('span'); content.textContent = 'caller content';
                const block = paintingBlock('goal', content, 'Goal'); document.body.append(block);
                return { same: block.lastElementChild === content, className: block.className,
                    label: block.querySelector('svg').getAttribute('aria-label'), text: block.textContent };
            });
            assert.equal(result.same, true); assert.match(result.className, /PaintingBlock.*goal/);
            assert.equal(result.label, '目標'); assert.equal(result.text, 'caller content');
        });


}
});
