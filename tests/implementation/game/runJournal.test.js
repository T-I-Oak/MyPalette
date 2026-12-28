import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { createRunJournal, journalDays, journalEventKey } = await import("../../../src/game/runJournal.js");

        await t.test('all changes preserve dates, direction, re-arrival, shipping and occurrence order', () => {
            const journal = createRunJournal();
            journal.request(1, { id: 'A01', step: 0 });
            journal.progress(1, { id: 'A01', step: 1 }, 0);
            journal.progress(3, { id: 'A01', step: 2 }, 1);
            journal.progress(4, { id: 'A01', step: 1 }, 2);
            journal.progress(4, { id: 'A01', step: 1 }, 1);
            journal.progress(4, { id: 'A01', step: 0 }, 1);
            journal.decline(4, { id: 'A01', step: 0 });
            journal.progress(5, { id: 'A01', step: 2 }, 0);
            journal.progress(6, { id: 'A01', step: 3 }, 2);
            const snapshot = journal.snapshot();
            assert.deepEqual(snapshot.progress.map(e => [e.day, e.order, e.fromStep, e.card.step]),
                [[1,2,0,1], [3,3,1,2], [4,4,2,1], [4,5,1,0], [5,7,0,2], [6,8,2,3]]);
            assert.deepEqual(journalDays(snapshot, 6).find(e => e.day === 4).events.map(e => e.kind),
                ['progress', 'progress', 'decline']);
            snapshot.progress[0].card.step = 99;
            assert.equal(journal.snapshot().progress[0].card.step, 1);
        });

        await t.test('journal uses game peak and reserved order without collecting credit', () => {
            const journal = createRunJournal();
            journal.request(1, { id: 'A01', step: 0 });
            const peak = { day: 2, value: 4, order: journal.nextOrder() };
            journal.decline(2, { id: 'A01', step: 0 });
            const snapshot = journal.snapshot(peak);
            assert.deepEqual(snapshot.credit, peak);
            assert.deepEqual(journalDays(snapshot, 2)[1].events.map(e => e.kind), ['credit', 'decline', 'close']);
            snapshot.credit.value = 99; assert.equal(journal.snapshot(peak).credit.value, 4);
        });

        await t.test('recap includes opening and closing, omits empty days and preserves input records', () => {
            const journal = createRunJournal();
            journal.request(1, { id: 'A01', step: 0 });
            journal.progress(3, { id: 'A01', step: 1 }, 0);
            const snapshot = journal.snapshot();
            const days = journalDays(snapshot, 3);
            assert.equal(days.length, 2);
            assert.equal(days[0].events[0].kind, 'open');
            assert.equal(days[1].day, 3);
            assert.equal(days[1].events.at(-1).kind, 'close');
            assert.equal(days[0].events[1].kind, 'request');
            assert.equal(snapshot.requests.length, 1);
        });

        await t.test('initial credit is not a peak event', () => {
            const journal = createRunJournal();
            assert.equal(journal.snapshot({ value: 3, day: 1, order: null }).credit, null);
            assert.equal(journal.snapshot().credit, null);
        });

        await t.test('progress wording distinguishes direction and names each production stage', () => {
            for (const [fromStep, step, key] of [[0,1,'journalProgress1'], [0,2,'journalProgress2'],
                [2,0,'journalRetreat0'], [2,1,'journalRetreat1'], [2,3,'journalShip']]) {
                assert.equal(journalEventKey({ kind: 'progress', fromStep, card: { step } }), key);
            }
            assert.equal(journalEventKey({ kind: 'decline' }), 'journalDecline');
        });
    }
});
