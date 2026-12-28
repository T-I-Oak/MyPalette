import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/gallery/completion-ribbon.png'],
    async always(t, context) {
        await t.test('framing preserves all four edges and only completed cards receive a decorative ribbon', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { framedArtwork, galleryCertificate } = await import('./src/game/galleryArtwork.js');
                const frame = framedArtwork('A01', 2), unfinished = galleryCertificate('A01', 2), completed = galleryCertificate('A01', 3);
                document.body.append(frame, unfinished, completed);
                const ribbon = completed.querySelector('.GalleryCompletionRibbon');
                return { edges: [...frame.querySelectorAll('.FrameEdge')].map(edge => edge.dataset.edge),
                    unfinished: unfinished.querySelectorAll('.GalleryCompletionRibbon').length,
                    art: frame.querySelectorAll('.PaintingArtwork').length,
                    ribbon: { src: new URL(ribbon.src).pathname, alt: ribbon.alt, draggable: ribbon.draggable, hidden: ribbon.getAttribute('aria-hidden') } };
            });
            assert.deepEqual(result.edges, ['top', 'right', 'bottom', 'left']); assert.equal(result.art, 1); assert.equal(result.unfinished, 0);
            assert.deepEqual(result.ribbon, { src: '/MyPalette/assets/gallery/completion-ribbon.png', alt: '', draggable: false, hidden: 'true' });
        });
    },
});
