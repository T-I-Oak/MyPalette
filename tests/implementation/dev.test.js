import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/dev.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installDom } = await import('../helpers/dom.js');
        const { loadOrchestrator, flushTasks } = await import('../helpers/loadOrchestrator.js');
        for (const mode of ['menu', 'settings', 'icons', 'failure']) await t.test('開発入口の読み込みと委譲 ' + mode, async t => {
            const { root, document } = installDom(t), version = document.createElement('span'), header = document.createElement('header'), label = document.createElement('span');
            header.append(label); document.body.append(header, version); const calls = [], oldLocation = globalThis.location;
            globalThis.location = { hash: mode === 'menu' ? '' : '#' + (mode === 'failure' ? 'settings' : mode), pathname: '/dev.html', search: '', reload: () => calls.push('reload') };
            t.after(() => { globalThis.location = oldLocation; });
            document.querySelector = selector => ({ '#app-version': version, '#editor': root, 'header': header, 'header > span': label })[selector];
            const saved = { document: { cards: [] }, revision: 7 }, evaluation = { test: 1 }, reader = () => {};
            await loadOrchestrator(t, source, {
                './version.js': { initializeAppVersion: () => 'test-version' },
                './editor.js': { mountEditor: (...args) => calls.push(['editor', ...args]) },
                './icons/lab.js': { mountIconLab: (...args) => calls.push(['icons', ...args]) },
                './effectEvaluation.js': { readEvaluation: reader },
                './settingsStorage.js': { loadSettings: async () => { if (mode === 'failure') throw Error('broken'); return saved; },
                    loadSettingsFile: async (url, parse) => { assert.equal(url, '/api/effect-evaluation'); assert.equal(parse, reader); return evaluation; } },
            });
            await flushTasks(); assert.equal(version.textContent, 'test-version');
            if (mode === 'settings') assert.deepEqual(calls[0], ['editor', root, saved.document, 7, evaluation]);
            if (mode === 'icons') { assert.equal(calls[0][0], 'icons'); assert.equal(calls[0][1], root); }
            if (mode === 'menu') { const buttons = root.querySelectorAll('button'); assert.equal(buttons.length, 2); await buttons[0].click(); assert.equal(location.hash, 'settings'); assert.deepEqual(calls, ['reload']); }
            if (mode === 'failure') { assert.match(root.textContent, /broken/); await root.querySelector('button').click(); assert.deepEqual(calls, ['reload']); }
        });
    }
});
