import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOrchestrator } from '../../helpers/loadOrchestrator.js';

test('記録日はローカル時刻の年月日・時分をゼロ埋めで表示する', async t => {
    const { recordDate } = await loadOrchestrator(t,
        new URL('../../../src/game/recordsScreen.js', import.meta.url), {
            './galleryViewer.js': { createGalleryViewer: () => {} },
        });
    const local = (...parts) => new Date(...parts).getTime();
    assert.equal(recordDate(local(2026, 0, 5, 9, 7)), '2026/01/05 09:07');
    assert.equal(recordDate(local(2026, 11, 31, 23, 59)), '2026/12/31 23:59');
    assert.equal(recordDate(local(2027, 0, 1, 0, 0)), '2027/01/01 00:00');
});
