import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('順位取得・代表作品・指標切替・終了と所有資源の解除を接続する', async t => {
            const { installDom } = await import('../../helpers/dom.js');
            const { root, document } = installDom(t), calls = [], records = {}, definitions = {};
            const entries = [{ order: 7, endedAt: 0, fame: 12, day: 3, shipped: 1, maxCredit: 4, paintings: [{ id: 'A01', step: 2 }] }];
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
            const { createRecordsScreen } = await loadOrchestrator(t, new URL('../../../src/game/recordsScreen.js', import.meta.url), {
                './personalRecords.js': { rankingMetrics: ['fame', 'day', 'shipped', 'maxCredit'], rankedResults: (r, metric) => { assert.equal(r, records); calls.push(['rank', metric]); return metric === 'day' ? [] : entries; } },
                './galleryArtwork.js': { framedArtwork: (...args) => { calls.push(['art', ...args]); return document.createElement('div'); } },
                './galleryViewer.js': { createGalleryViewer: (host, r, d) => { assert.equal(r, records); assert.equal(d, definitions); return { open: (...args) => calls.push(['open', ...args]), dispose: () => calls.push('viewer.dispose') }; } },
                './paintingImages.js': { releasePaintings: node => calls.push(['release', node]) },
                '../cardNames.js': { cardName: id => `name:${id}` },
                '../ui/scrollBar.js': { createScrollBar: () => ({ element: document.createElement('div'), refresh: () => calls.push('refresh'), dispose: () => calls.push('bar.dispose') }) },
            });
            const screen = createRecordsScreen(root, records, definitions, () => calls.push('exit'));
            const painting = screen.element.querySelector('.RecordPainting');
            assert.equal(painting.dataset.selectedStep, '2'); assert.match(painting.getAttribute('aria-label'), /name:A01/);
            await painting.click(); assert.deepEqual(calls.find(c => Array.isArray(c) && c[0] === 'open'), ['open', 'A01', 2, painting]);
            assert.deepEqual(calls.find(c => Array.isArray(c) && c[0] === 'art'), ['art', 'A01', 2]);
            const viewport = screen.element.querySelector('.RecordsViewport'); viewport.scrollTop = 80;
            await screen.element.querySelector('.RecordsMetrics').children[1].click();
            assert.ok(screen.element.querySelector('.RecordsEmpty')); assert.equal(viewport.scrollTop, 0);
            assert.deepEqual(calls.filter(c => Array.isArray(c) && c[0] === 'rank'), [['rank', 'fame'], ['rank', 'day']]);
            await screen.element.querySelector('.RecordsFooter').children[0].click(); assert.ok(calls.includes('exit'));
            screen.dispose(); assert.equal(screen.element.parentNode, null);
            assert.ok(calls.includes('viewer.dispose')); assert.ok(calls.includes('bar.dispose'));
            assert.ok(calls.some(c => Array.isArray(c) && c[0] === 'release' && c[1] === screen.element));
        });
    },
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        await t.test('記録日はローカル時刻の年月日・時分をゼロ埋めで表示する', async t => {
            const { recordDate } = await loadOrchestrator(t,
                new URL('../../../src/game/recordsScreen.js', import.meta.url), {
                    './galleryViewer.js': { createGalleryViewer: () => {} },
                });
            const local = (...parts) => new Date(...parts).getTime();
            assert.equal(recordDate(local(2026, 0, 5, 9, 7)), '2026/01/05 09:07');
            assert.equal(recordDate(local(2026, 11, 31, 23, 59)), '2026/12/31 23:59');
            assert.equal(recordDate(local(2027, 0, 1, 0, 0)), '2027/01/01 00:00');
        });
    }
});
