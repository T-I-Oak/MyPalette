import test from 'node:test';
import assert from 'node:assert/strict';
import { createShareController } from '../../../src/game/resultShareController.js';
import { shareResultImage } from '../../../src/game/resultShareService.js';

const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
test('language replacement and disposal discard old images and notifications', async () => {
    const jobs = [], notices = [];
    const controller = createShareController({ generate: signal => { const job = deferred(); jobs.push({ ...job, signal }); return job.promise; },
        share: async () => 'copied', update() {}, copied: () => notices.push('copied') });
    const first = controller.prepare(); const second = controller.prepare();
    assert.equal(jobs[0].signal.aborted, true);
    jobs[0].resolve('old'); await first; assert.equal(controller.state, 'preparing');
    jobs[1].resolve('new'); await second; assert.equal(controller.state, 'ready');
    await controller.send('text'); assert.deepEqual(notices, ['copied']);
    const third = controller.prepare(); controller.dispose(); jobs[2].resolve('late'); await third;
    assert.equal(controller.state, 'disposed');
});
test('sharing is exclusive, retryable and silent after disposal', async () => {
    const job = deferred(); let calls = 0, notices = 0;
    const controller = createShareController({ generate: async () => 'png', share: () => { calls++; return job.promise; }, update() {}, copied() { notices++; } });
    await controller.prepare(); const sending = controller.send('text'); await controller.send('text');
    assert.equal(calls, 1); controller.dispose(); job.resolve('copied'); await sending; assert.equal(notices, 0);
    const retry = createShareController({ generate: async () => 'png', share: async () => { throw Error('denied'); }, update() {}, copied() {} });
    await retry.prepare(); await retry.send('text'); assert.equal(retry.state, 'failed');
    await retry.prepare(); assert.equal(retry.state, 'ready');
});
test('desktop copies PNG; desktop-mode iPad shares a file; cancellation is silent', async () => {
    const blob = new Blob(['png'], { type: 'image/png' }); let copied, shared;
    class Item { constructor(data) { this.data = data; } }
    const desktop = { userAgent: 'Windows', clipboard: { write: async data => { copied = data; } } };
    assert.equal(await shareResultImage(blob, 'text', { navigatorRef: desktop, ClipboardItemCtor: Item }), 'copied');
    assert.equal(copied[0].data['image/png'], blob);
    const ipad = { userAgent: 'Macintosh', maxTouchPoints: 5, canShare: () => true, share: async data => { shared = data; } };
    assert.equal(await shareResultImage(blob, 'text', { navigatorRef: ipad }), 'shared');
    assert.equal(shared.files[0].type, 'image/png'); assert.equal(shared.title, 'My Palette'); assert.equal(shared.text, 'text');
    ipad.share = async () => { throw new DOMException('cancel', 'AbortError'); };
    assert.equal(await shareResultImage(blob, 'text', { navigatorRef: ipad }), 'cancelled');
    await assert.rejects(shareResultImage(blob, 'text', { navigatorRef: { userAgent: 'Android' } }));
});

test('language change during sharing keeps the new image blocked until the old API settles', async () => {
    const job = deferred(); let notices = 0, calls = 0;
    const controller = createShareController({ generate: async () => 'png', share: () => { calls++; return job.promise; }, update() {}, copied() { notices++; } });
    await controller.prepare(); const sending = controller.send('old'); await controller.prepare();
    assert.equal(controller.state, 'sharing'); await controller.send('new'); assert.equal(calls, 1);
    job.resolve('copied'); await sending; assert.equal(controller.state, 'ready'); assert.equal(notices, 0);
});

test('failed preparation retries, while failed sharing reuses the prepared PNG', async () => {
    let generations = 0, writes = 0;
    const controller = createShareController({ generate: async () => { if (++generations === 1) throw Error('logo'); return 'png'; },
        share: async blob => { assert.equal(blob, 'png'); if (++writes === 1) throw Error('permission'); return 'shared'; }, update() {}, copied() {} });
    await controller.prepare(); assert.equal(controller.state, 'failed');
    await controller.retry('text'); assert.equal(controller.state, 'ready');
    await controller.send('text'); assert.equal(controller.state, 'failed');
    await controller.retry('text'); assert.equal(controller.state, 'ready'); assert.equal(generations, 2);
    await controller.send('text'); assert.equal(generations, 2); assert.equal(writes, 3);
});
