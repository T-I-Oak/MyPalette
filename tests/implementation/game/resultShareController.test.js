import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { createShareController } = await import("../../../src/game/resultShareController.js");

        const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

        await t.test('language replacement and disposal discard old images and notifications', async () => {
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

        await t.test('sharing is exclusive, retryable and silent after disposal', async () => {
            const job = deferred(); let calls = 0, notices = 0;
            const controller = createShareController({ generate: async () => 'png', share: () => { calls++; return job.promise; }, update() {}, copied() { notices++; } });
            await controller.prepare(); const sending = controller.send('text'); await controller.send('text');
            assert.equal(calls, 1); controller.dispose(); job.resolve('copied'); await sending; assert.equal(notices, 0);
            const retry = createShareController({ generate: async () => 'png', share: async () => { throw Error('denied'); }, update() {}, copied() {} });
            await retry.prepare(); await retry.send('text'); assert.equal(retry.state, 'failed');
            await retry.prepare(); assert.equal(retry.state, 'ready');
        });

        await t.test('language change during sharing keeps the new image blocked until the old API settles', async () => {
            const job = deferred(); let notices = 0, calls = 0;
            const controller = createShareController({ generate: async () => 'png', share: () => { calls++; return job.promise; }, update() {}, copied() { notices++; } });
            await controller.prepare(); const sending = controller.send('old'); await controller.prepare();
            assert.equal(controller.state, 'sharing'); await controller.send('new'); assert.equal(calls, 1);
            job.resolve('copied'); await sending; assert.equal(controller.state, 'ready'); assert.equal(notices, 0);
        });

        await t.test('failed preparation retries, while failed sharing reuses the prepared PNG', async () => {
            let generations = 0, writes = 0;
            const controller = createShareController({ generate: async () => { if (++generations === 1) throw Error('logo'); return 'png'; },
                share: async blob => { assert.equal(blob, 'png'); if (++writes === 1) throw Error('permission'); return 'shared'; }, update() {}, copied() {} });
            await controller.prepare(); assert.equal(controller.state, 'failed');
            await controller.retry('text'); assert.equal(controller.state, 'ready');
            await controller.send('text'); assert.equal(controller.state, 'failed');
            await controller.retry('text'); assert.equal(controller.state, 'ready'); assert.equal(generations, 2);
            await controller.send('text'); assert.equal(generations, 2); assert.equal(writes, 3);
        });
    },
});
