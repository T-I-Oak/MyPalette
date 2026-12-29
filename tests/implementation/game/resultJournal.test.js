import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/resultJournal.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/icons/icon-credit.webp', 'public/assets/my-palette-logo.png'],

    async always(t) {
        await t.test('日誌のイベントと代表作品を表示し、詳細・共有・終了へ接続して解放する', async t => {
            const { installDom } = await import('../../helpers/dom.js'); const { root, document } = installDom(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js'); const calls = [];
            const result = { day: 3, journal: {}, representativePaintings: [{ id: 'A01' }], definitions: {} };
            const { createResultJournal } = await loadOrchestrator(t, source, {
                './runJournal.js': { journalDays: (j, day) => { assert.equal(j, result.journal); assert.equal(day, 3); return [{ day: 1, events: [{ kind: 'request', card: { id: 'A01', step: 1 } }, { kind: 'credit', value: 2 }] }]; }, journalEventKey: event => event.kind },
                './gameMessages.js': { gameText: key => key }, '../cardNames.js': { cardName: id => id },
                './resultCover.js': { createResultCover: () => ({ element: document.createElement('div'), draw: () => calls.push('cover.draw'), dispose: () => calls.push('cover.dispose') }) },
                '../ui/scrollBar.js': { createScrollBar: () => ({ element: document.createElement('div'), refresh: () => calls.push('bar.refresh'), dispose: () => calls.push('bar.dispose') }) },
                './cardDetail.js': { showCardDetail: options => { calls.push(['detail', options]); return { close: () => calls.push('detail.close') }; } },
                './Card.js': { Card: class {} }, '../cardIcons.js': { releasePaintingIcons: () => calls.push('icons.release') },
                './paintingImages.js': { releasePaintings: () => calls.push('images.release') },
                './paintingArtworkElement.js': { paintingArtworkElement: (id, step) => { calls.push(['art', id, step]); return document.createElement('div'); } },
                './resultShare.js': { createResultShare: (r, cover, button) => { assert.equal(r, result); assert.equal(button.disabled, true); return { refresh: () => calls.push('share.refresh'), dispose: () => calls.push('share.dispose') }; } },
            });
            const journal = createResultJournal(root, result, () => calls.push('exit')); root.append(journal.panel);
            assert.equal(journal.panel.querySelectorAll('.JournalEvent').length, 2); assert.equal(journal.panel.querySelectorAll('.JournalRepresentative').length, 1);
            await journal.panel.querySelector('.JournalThumbnail').click(); assert.equal(calls.find(c => Array.isArray(c) && c[0] === 'detail')[1].source.dataset.selectedStep, 1);
            journal.viewport.clientHeight = 100; await journal.panel.querySelectorAll('.ScrollArrow')[1].click(); assert.equal(journal.viewport.scrollTop, 80);
            journal.refresh(); assert.ok(['cover.draw', 'bar.refresh', 'share.refresh'].every(c => calls.includes(c)));
            await journal.panel.querySelector('.JournalActions').children[1].click(); assert.ok(calls.includes('exit'));
            journal.dispose(); assert.equal(journal.panel.parentNode, null);
            assert.ok(['cover.dispose', 'bar.dispose', 'share.dispose', 'images.release', 'icons.release', 'detail.close'].every(c => calls.includes(c)));
        });
    }
});
