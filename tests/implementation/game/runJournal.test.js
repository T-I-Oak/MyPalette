import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunJournal, journalDays } from '../../../src/game/runJournal.js';

test('only the first arrival at each painting’s highest step remains in the recap', () => {
    const journal = createRunJournal();
    journal.progress(1, { id: 'A01', step: 1 });
    journal.progress(3, { id: 'A01', step: 2 });
    journal.progress(4, { id: 'A01', step: 1 });
    journal.progress(5, { id: 'A01', step: 2 });
    assert.deepEqual(journal.snapshot().progress, [{ day: 3, order: 2, card: { id: 'A01', step: 2 } }]);
    journal.progress(6, { id: 'A01', step: 3 });
    assert.equal(journal.snapshot().progress[0].day, 6);
    assert.equal(journal.snapshot().progress[0].card.step, 3);
});

test('credit peak keeps first arrival and snapshots are independent', () => {
    const journal = createRunJournal();
    journal.credit(1, 4); journal.credit(2, 3); journal.credit(3, 4);
    assert.deepEqual(journal.snapshot().credit, { day: 1, order: 1, value: 4 });
    journal.credit(4, 5);
    const snapshot = journal.snapshot(); snapshot.credit.value = 99;
    assert.equal(journal.snapshot().credit.value, 5);
});

test('recap includes opening and closing, omits empty days and preserves input records', () => {
    const journal = createRunJournal();
    journal.request(1, { id: 'A01', step: 0 });
    journal.progress(3, { id: 'A01', step: 1 });
    const snapshot = journal.snapshot();
    const days = journalDays(snapshot, 3);
    assert.equal(days.length, 2);
    assert.equal(days[0].events[0].kind, 'open');
    assert.equal(days[1].day, 3);
    assert.equal(days[1].events.at(-1).kind, 'close');
    assert.equal(days[0].events[1].kind, 'request');
    assert.equal(snapshot.requests.length, 1);
});

test('initial credit is not a peak event', () => {
    const journal = createRunJournal();
    journal.credit(1, 3); journal.credit(2, 2); journal.credit(3, 3);
    assert.equal(journal.snapshot().credit, null);
});
