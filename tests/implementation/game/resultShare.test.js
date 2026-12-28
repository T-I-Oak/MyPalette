import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('share view waits for cover, connects controller states, language replacement and disposal', async t => {
            const { installDom } = await import('../../helpers/dom.js');
            const { loadOrchestrator, deferred, flushTasks } = await import('../../helpers/loadOrchestrator.js');
            const { createShareController } = await import('../../../src/game/resultShareController.js');
            const { document } = installDom(t);
            const button = document.createElement('button'), status = document.createElement('output');
            const jobs = [], sent = []; let language = 'ja', listener, unsubscribed = 0, confirmations = 0;
            const { createResultShare } = await loadOrchestrator(t, new URL('../../../src/game/resultShare.js', import.meta.url), {
                '../../../GameWorksOAK/src/lib/core/i18n.js': {
                    getActiveLanguage: () => language,
                    onLanguageChange: callback => { listener = callback; return () => unsubscribed++; },
                },
                './resultShareController.js': { createShareController },
                './resultShareImage.js': { createResultShareImage: (_result, _layout, signal) => {
                    const job = deferred(); jobs.push({ ...job, signal }); return job.promise;
                } },
                './resultShareService.js': { shareResultImage: async (blob, text) => { sent.push({ blob, text }); return 'copied'; } },
                './resultShareConfirm.js': { showResultShareConfirm: () => { confirmations++; return { dispose: () => confirmations-- }; } },
                './gameMessages.js': { gameText: key => `${language}:${key}` },
            });
            const cover = { layout: null };
            const view = createResultShare({ day: 2, fame: 3, shipped: ['A01'] }, cover, button, status);
            view.refresh(); assert.equal(jobs.length, 0);
            cover.layout = {}; view.refresh(); view.refresh();
            assert.equal(jobs.length, 1); assert.equal(button.disabled, true); assert.equal(status.textContent, 'ja:sharePreparing');
            jobs[0].resolve('first-png'); await flushTasks();
            assert.equal(button.disabled, false); await button.click(); await flushTasks();
            assert.equal(sent[0].blob, 'first-png'); assert.match(sent[0].text, /ja:shareResult/); assert.equal(confirmations, 1);
            language = 'en'; listener(); assert.equal(confirmations, 0); assert.equal(jobs.length, 2);
            assert.equal(button.disabled, true); jobs[1].resolve('second-png'); await flushTasks();
            assert.equal(button.textContent, 'en:journalShare'); await button.click(); await flushTasks();
            assert.match(sent[1].text, /en:shareResult/); assert.equal(sent[1].blob, 'second-png');
            view.dispose(); assert.equal(unsubscribed, 1); assert.equal(confirmations, 0);
            await button.click(); assert.equal(sent.length, 2);
        });
    },
});
