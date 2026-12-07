import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from '../../helpers/dom.js';
import { loadOrchestrator } from '../../helpers/loadOrchestrator.js';
import { getLanguage, getActiveLanguage, setLanguage, clearL10nCache } from '../../../../GameWorksOAK/src/lib/core/i18n.js';

async function setup(t, saved) {
    const { root, document } = installDom(t);
    const create = document.createElement;
    document.createElement = tag => {
        const node = create(tag); node.appendChild = child => node.append(child); return node;
    };
    let value = saved;
    globalThis.localStorage = { getItem: () => value, setItem: (_key, next) => { value = next; } };
    clearL10nCache(); t.after(clearL10nCache);
    const { createSettings } = await loadOrchestrator(t, new URL('../../../src/ui/createSettings.js', import.meta.url));
    const settings = createSettings(document.body);
    t.after(() => settings.dispose());
    return { root, settings, choices: settings.dialog.querySelectorAll('[data-language]') };
}

test('初回は日本語、設定を開く前に対応言語を登録し、共有の未対応言語を保持する', async t => {
    const { settings, choices } = await setup(t, 'zh');
    assert.equal(getLanguage(), 'zh'); assert.equal(getActiveLanguage(), 'en');
    assert.equal(settings.button.getAttribute('aria-label'), 'Settings');
    assert.equal(settings.button.textContent, '', 'gear has no visible settings text');
    assert.equal(choices.length, 2);
    assert.deepEqual(choices.map(choice => choice.textContent), ['日本語', 'English']);
    assert.equal(choices[1].getAttribute('aria-pressed'), 'true');
    await settings.button.click(); assert.equal(settings.dialog.open, true);
    await choices[0].click(); assert.equal(getLanguage(), 'ja');
    assert.equal(choices[0].getAttribute('aria-pressed'), 'true');
    settings.dialog.close(); assert.equal(settings.button.getAttribute('aria-expanded'), 'false');
});

test('設定の開閉と外部言語変更は盤面を保持し、破棄後の言語購読を解除する', async t => {
    const { root, settings, choices } = await setup(t);
    assert.equal(getActiveLanguage(), 'ja');
    const selected = document.createElement('button'); selected.dataset.selected = 'D1'; root.append(selected);
    await settings.button.click(); setLanguage('en'); settings.dialog.close();
    assert.equal(root.children[0], selected); assert.equal(selected.dataset.selected, 'D1');
    assert.equal(choices[1].getAttribute('aria-pressed'), 'true');
    settings.dispose(); setLanguage('ja');
    assert.equal(choices[1].getAttribute('aria-pressed'), 'true', 'disposed settings no longer subscribe');
});

test('ゲーム中はストック固定層へ所属し、タイトルへ戻っても同じボタンを使う', async t => {
    const { root, settings } = await setup(t);
    const fixedLayer = document.createElement('div'); root.append(fixedLayer);
    const original = settings.button;
    settings.attachTo(fixedLayer);
    assert.equal(settings.button.parentNode, fixedLayer);
    assert.equal(settings.button.classList.contains('state-in-area'), true);
    assert.equal(settings.dialog.parentNode, document.body);
    await settings.button.click(); assert.equal(settings.dialog.open, true); settings.dialog.close();
    settings.attachTo(null);
    assert.equal(settings.button, original);
    assert.equal(settings.button.parentNode, document.body);
    assert.equal(settings.button.classList.contains('state-in-area'), false);
    assert.equal(fixedLayer.children.length, 0);
});
