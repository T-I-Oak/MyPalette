import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/main.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installDom } = await import('../helpers/dom.js');
        const { loadOrchestrator } = await import('../helpers/loadOrchestrator.js');
        for (const failure of [null, 'settings', 'graphics']) await t.test('起動入口の準備・失敗復帰・ゲームへの引渡し ' + failure, async t => {
            const { root, document } = installDom(t), calls = [], layout = document.createElement('div'), stock = document.createElement('div'); layout.className = 'LayoutContent'; root.append(layout);
            document.documentElement = document.createElement('html'); document.querySelector = selector => selector === '#layout-screen' ? root : document.createElement('button');
            const title = document.createElement('section'), notice = document.createElement('p'), graphics = { dispose: () => calls.push('graphics.dispose') };
            let menu, failed = Boolean(failure), mounted, resultCallbacks;
            const saved = { cards: [] }, screen = { areas: new Map([['stock', { fixedLayer: stock }]]), render: () => calls.push('render') }, presentation = {};
            await loadOrchestrator(t, source, {
                './version.js': { initializeAppVersion: () => 'test' },
                '../../GameWorksOAK/src/lib/core/i18n.js': { getActiveLanguage: () => 'ja', onLanguageChange: () => () => {} },
                './ui/browserInteraction.js': Object.fromEntries(['preventGameControlFocus', 'preventBrowserZoom', 'preventBrowserContextMenu'].map(n => [n, () => () => {}])),
                './ui/createSettings.js': { createSettings: () => ({ attachTo: node => calls.push(['attach', node]), dispose() {} }) },
                './ui/title/menuEntries.js': { titleMenuEntries: [{ id: 'start', unlocked: true }] },
                './ui/createTitleScreen.js': { createTitleScreen: () => ({ screen: title, notice, setMenuItems(items) {
                    menu = items.map(item => ({ ...item, button: document.createElement('button') })); return menu;
                } }) },
                './ui/screenLayout/createLayoutScreen.js': { createLayoutScreen: () => screen },
                './settingsStorage.js': { loadSettingsResult: async () => ({ ok: !(failed && failure === 'settings'), document: saved }) },
                './dice/resultGraphics.js': { loadResultGraphicsResult: async () => ({ ok: !(failed && failure === 'graphics'), graphics }) },
                './game/layoutPresentation.js': { createLayoutPresentation: (s, g) => { assert.equal(s, screen); assert.equal(g, graphics); return presentation; } },
                './game/view.js': { mountGame: (...args) => { mounted = args; return { dispose: () => calls.push('game.dispose') }; } },
                './game/resultScreen.js': { createResultScreen: (host, callbacks) => { resultCallbacks = callbacks; return { begin() {}, show: value => calls.push(['show', value]), dispose() {} }; } },
                './game/galleryRecords.js': { loadGalleryRecords: () => ({ unlocked: false }), saveGalleryResult: () => ({ entry: { paintings: [{ id: 'A01', step: 3 }] } }) },
                './game/galleryScreen.js': { createGalleryScreen() {} }, './game/recordsScreen.js': { createRecordsScreen() {} },
            });
            assert.equal(layout.hidden, true); assert.equal(title.hidden, false);
            const starting = menu[0].onSelect(); assert.equal(menu[0].button.disabled, true); await starting;
            if (failure) { assert.equal(mounted, undefined); assert.equal(title.hidden, false); assert.equal(menu[0].button.disabled, false); assert.ok(calls.includes('graphics.dispose')); failed = false; await menu[0].onSelect(); }
            assert.equal(mounted[0], root); assert.equal(mounted[1], saved); assert.equal(mounted[2], presentation);
            assert.equal(layout.hidden, false); assert.equal(title.hidden, true);
            const result = {}; mounted[3](result); assert.deepEqual(result.representativePaintings, [{ id: 'A01', step: 3 }]);
            resultCallbacks.onExit(); assert.ok(calls.includes('game.dispose')); assert.equal(layout.hidden, true); assert.equal(title.hidden, false);
        });
    }
});
