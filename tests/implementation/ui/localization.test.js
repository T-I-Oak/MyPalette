import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from '../../helpers/dom.js';
import { bindText, bindAttribute, refreshLocalized } from '../../../src/ui/localization.js';
import { setLanguage, clearL10nCache } from '../../../../GameWorksOAK/src/lib/core/i18n.js';
import { gameMessages } from '../../../src/game/gameMessages.js';
import { loadOrchestrator } from '../../helpers/loadOrchestrator.js';

test('言語変更は同じ操作要素・選択・リスナーを保持し、動的な値も更新する', async t => {
    const { root } = installDom(t);
    const values = new Map();
    globalThis.localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
    t.after(() => { delete globalThis.localStorage; clearL10nCache(); });
    const button = document.createElement('button'), icon = document.createElement('span');
    const label = document.createElement('span');
    let selected = true, clicked = 0;
    button.append(icon, label); root.append(button);
    button.addEventListener('click', () => clicked++);
    bindText(label, () => gameMessages().diceList);
    bindAttribute(button, 'aria-label', () => selected ? gameMessages().closeDiceList : gameMessages().openDiceList);
    assert.equal(label.textContent, 'ダイスリスト');
    setLanguage('en'); refreshLocalized(root);
    assert.equal(label.textContent, 'Dice list');
    assert.equal(button.getAttribute('aria-label'), 'Close dice list');
    assert.equal(button.children[0], icon);
    selected = false; refreshLocalized(root);
    assert.equal(button.getAttribute('aria-label'), 'Open dice list');
    await button.click(); assert.equal(clicked, 1);
    button.remove(); setLanguage('ja'); refreshLocalized(root);
    assert.equal(label.textContent, 'Dice list', 'detached views are not retained or updated');
});

test('情報表示のリセット後も言語更新が続き、新しいゲームの名声と信用を読み上げる', async t => {
    const { root, document } = installDom(t);
    const values = new Map();
    globalThis.localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
    globalThis.matchMedia = () => ({ matches: true });
    t.after(clearL10nCache);
    const createElement = document.createElement;
    document.createElement = tag => {
        const node = createElement(tag);
        if (tag === 'canvas') node.getContext = () => ({});
        return node;
    };
    const { createInfoPresentation } = await loadOrchestrator(t, new URL('../../../src/game/infoPresentation.js', import.meta.url), {
        '../icons/laurel.js': { drawFameIcon() {} },
        './dayStartMotion.js': { createDayStartMotion() {} },
    });
    const info = createInfoPresentation({ logicalWidth: 500 }, root, {});
    const fame = root.querySelector('.InfoDay').children[1];
    const credit = root.querySelector('.InfoCreditRow');
    const menu = document.createElement('button');
    root.append(bindText(menu, () => gameMessages().start));
    const state = { day: 1, fame: 0, credit: 3, flyers: 0, orderCost: 3, progress: 0, phase: 'awaitingStart' };
    info.present(state);
    assert.equal(fame.getAttribute('aria-label'), '名声 0');
    assert.equal(credit.getAttribute('aria-label'), '信用 3');

    info.reset();
    setLanguage('en');
    refreshLocalized(root);
    assert.equal(menu.textContent, 'Start game');
    assert.equal(fame.getAttribute('aria-label'), '');
    assert.equal(credit.getAttribute('aria-label'), '');
    assert.equal(credit.getAttribute('aria-description'), '');

    info.present({ ...state, fame: 2 });
    assert.equal(fame.getAttribute('aria-label'), 'Fame: 2');
    assert.equal(credit.getAttribute('aria-label'), 'Credit: 3');
    setLanguage('ja');
    refreshLocalized(root);
    assert.equal(fame.getAttribute('aria-label'), '名声 2');
    assert.equal(credit.getAttribute('aria-label'), '信用 3');
});
