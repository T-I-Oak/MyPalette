import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/galleryViewer.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('指定作品を拡大し、詳細と背景のinertを復帰させて閉じる', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { createGalleryViewer } = await import('/MyPalette/src/game/galleryViewer.js');
                const { cards } = await (await fetch('/MyPalette/data/cards.json')).json();
                const screen = document.createElement('main'), source = document.createElement('div'); source.dataset.selectedStep = '2'; screen.append(source); document.body.append(screen);
                const records = { totalGames: 1, counts: { A01: [0, 0, 1, 0] } }, definitions = Object.fromEntries(cards.map(c => [c.id, c]));
                const viewer = createGalleryViewer(screen, records, definitions); viewer.open('A01', 2, source);
                const zoom = screen.querySelector('.GalleryZoom'), locked = source.inert, rows = zoom.querySelectorAll('.GalleryStatistic').length;
                zoom.querySelector('.GalleryZoomControls button').click(); const detail = Boolean(screen.querySelector('.GameCardDetail'));
                viewer.close(); const restored = !source.inert && !screen.querySelector('.GalleryZoom') && !screen.querySelector('.GameCardDetail');
                viewer.dispose(); return { locked, rows, detail, restored };
            }, { reducedMotion: 'reduce' });
            assert.deepEqual(result, { locked: true, rows: 3, detail: true, restored: true });
        });
    }
});
