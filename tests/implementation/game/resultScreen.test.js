import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/resultScreen.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installCanvas } = await import('../../helpers/canvas.js');
        const { loadOrchestrator, deferred } = await import('../../helpers/loadOrchestrator.js');
        for (const abort of [false, true]) await t.test('画像待機・準備完了通知・背景復帰を一度だけ行う ' + abort, async t => {
            const { root, document } = installCanvas(t), loading = deferred(), calls = [];
            const background = document.createElement('div'); root.append(background);
            let journal, imageSignal;
            const { createResultScreen } = await loadOrchestrator(t, source, {
                '../ui/gameModal.js': { hasGameModal: () => false },
                './paintingImages.js': { imageTimeout: 100, paintingReady: (img, signal) => { imageSignal = signal; return loading.promise; } },
                './playAnimation.js': { animateProgress: async (duration, draw) => { draw(1); return true; } },
                './resultJournal.js': { createResultJournal: (host, result, onExit) => {
                    calls.push(['journal', result, onExit]); const panel = document.createElement('section'), viewport = document.createElement('div');
                    panel.append(viewport, document.createElement('img'));
                    return journal = { panel, viewport, cover: { layout: 'layout' }, refresh() { calls.push('refresh'); }, dispose() { calls.push('dispose'); } };
                } },
            });
            const exit = () => {}, result = { day: 1 }, screen = createResultScreen(root, { onExit: exit, onReady: p => calls.push(['ready', p]) });
            screen.begin(); screen.begin(); const shown = screen.show(result); await Promise.resolve();
            assert.equal(root.querySelectorAll('.ResultScreen').length, 1); assert.equal(background.inert, true); assert.equal(journal.panel.inert, true);
            if (abort) screen.dispose(); loading.resolve({ status: abort ? 'aborted' : 'success' }); await shown;
            assert.equal(calls.filter(c => Array.isArray(c) && c[0] === 'ready').length, abort ? 0 : 1);
            if (!abort) { assert.equal(journal.panel.inert, false); await screen.show(result); assert.equal(screen.layout, 'layout'); screen.dispose(); }
            assert.equal(imageSignal.aborted, true); assert.equal(background.inert, false);
            assert.equal(calls.filter(c => c === 'dispose').length, 1); assert.equal(root.querySelector('.ResultScreen'), null);
            assert.deepEqual(calls[0], ['journal', result, exit]);
        });
    }
});
