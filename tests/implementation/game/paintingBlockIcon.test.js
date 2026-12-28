import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('all block kinds produce distinct accessible SVG artwork', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const shapes = await page.evaluate(async () => {
                const { paintingBlockIcon } = await import('./src/game/paintingBlockIcon.js');
                return ['goal', 'play', 'reward', 'special'].map(kind => {
                    const element = paintingBlockIcon(kind, `description:${kind}`), svg = element.firstElementChild;
                    return { label: svg.getAttribute('aria-label'), role: svg.getAttribute('role'), viewBox: svg.getAttribute('viewBox'), shape: svg.innerHTML };
                });
            });
            assert.equal(new Set(shapes.map(shape => shape.shape)).size, 4);
            shapes.forEach((shape, index) => {
                assert.equal(shape.label, `description:${['goal', 'play', 'reward', 'special'][index]}`);
                assert.equal(shape.role, 'img'); assert.equal(shape.viewBox, '0 0 24 24'); assert.ok(shape.shape.includes('<path'));
            });
        });
    },
});
