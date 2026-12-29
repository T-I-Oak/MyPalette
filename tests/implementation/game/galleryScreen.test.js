import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/galleryScreen.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/gallery/exhibition-room.png'],

    async always(t) {
        await t.test('記録の作品・選択サイズ・スクロール・終了を各境界へ渡し、監視を解放する', async t => {
            const { installCanvas } = await import('../../helpers/canvas.js'); const { root, document, observations } = installCanvas(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js'); const calls = [], records = { cards: { A01: 2 } }, definitions = {};
            const { createGalleryScreen } = await loadOrchestrator(t, source, {
                './galleryArtwork.js': { framedArtwork: (id, step) => { calls.push(['art', id, step]); return document.createElement('div'); }, galleryCertificate: () => document.createElement('div') },
                './galleryViewer.js': { createGalleryViewer: (host, r, d) => { assert.equal(r, records); assert.equal(d, definitions); return { open: (...args) => calls.push(['open', ...args]), dispose: () => calls.push('viewer.dispose') }; } },
                './galleryScroll.js': { createGalleryScroll: () => ({ controls: document.createElement('div'), refresh() {}, dispose: () => calls.push('scroll.dispose') }) },
                './gallerySizePreferences.js': { loadGallerySize: () => 'medium', saveGallerySize: value => calls.push(['size', value]) },
                './paintingImages.js': { releasePaintings: () => calls.push('release') }, '../cardNames.js': { cardName: id => id },
            });
            const screen = createGalleryScreen(root, records, definitions, () => calls.push('exit'));
            const viewport = screen.element.querySelector('.GalleryViewport'), content = screen.element.querySelector('.GalleryContent');
            Object.assign(screen.element, { clientWidth: 500, clientHeight: 400 }); Object.assign(viewport, { clientWidth: 500, clientHeight: 300 });
            content.scrollWidth = 800; content.computedStyle = { rowGap: '8', paddingLeft: '10', paddingRight: '10', getPropertyValue: () => '.7' };
            observations[0].callback(); assert.equal(content.style['--gallery-rows'], '3');
            await screen.element.querySelectorAll('.GallerySizeButton')[2].click(); assert.ok(calls.some(c => Array.isArray(c) && c[0] === 'size' && c[1] === 'large'));
            assert.equal(content.style['--gallery-rows'], '2');
            const exhibit = screen.element.querySelector('.GalleryExhibit'); await exhibit.click();
            assert.deepEqual(calls.find(c => Array.isArray(c) && c[0] === 'open'), ['open', 'A01', 2, exhibit]);
            viewport.scrollLeft = 15; await viewport.emit('scroll'); assert.equal(screen.element.querySelector('.GalleryRoomTrack').style.transform, 'translateX(-15px)');
            await screen.element.querySelector('.GalleryFooter').children[1].click(); assert.ok(calls.includes('exit'));
            screen.dispose(); assert.equal(screen.element.parentNode, null); assert.equal(observations[0].targets.size, 0);
            assert.ok(['viewer.dispose', 'scroll.dispose', 'release'].every(c => calls.includes(c)));
        });
    }
});
