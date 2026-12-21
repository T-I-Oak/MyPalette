import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from '../../helpers/dom.js';
import { hasGameModal, openGameModal } from '../../../src/ui/gameModal.js';

function setup(t) {
    const { root, document } = installDom(t);
    document.append(document.body);
    const observer = Object.getOwnPropertyDescriptor(globalThis, 'MutationObserver');
    globalThis.MutationObserver = class { observe() {} disconnect() {} };
    t.after(() => {
        if (observer) Object.defineProperty(globalThis, 'MutationObserver', observer);
        else delete globalThis.MutationObserver;
    });
    const panel = () => {
        const node = document.createElement('div');
        const button = document.createElement('button');
        node.append(button);
        return { node, button };
    };
    return { root, document, panel };
}

test('開くと背景をinertにし、閉じると背景が戻る', t => {
    const { root, panel } = setup(t);
    const { node } = panel();
    assert.equal(hasGameModal(), false);
    const close = openGameModal(node);
    assert.equal(hasGameModal(), true);
    assert.equal(root.inert, true);
    assert.equal(node.getAttribute('role'), 'dialog');
    close();
    assert.equal(hasGameModal(), false);
    assert.equal(root.inert, false);
    assert.equal(node.parentNode, null);
    close();
    assert.equal(hasGameModal(), false);
});

test('重ねて開くと下のモーダルを隠し、最前面を閉じると戻る', t => {
    const { panel } = setup(t);
    const first = panel(), second = panel();
    const closeFirst = openGameModal(first.node);
    const closeSecond = openGameModal(second.node);
    assert.equal(first.node.hidden, true);
    closeSecond();
    assert.equal(first.node.hidden, false);
    closeFirst();
    assert.equal(hasGameModal(), false);
});

test('最前面でないモーダルを先に閉じても最前面はそのまま残る', t => {
    const { panel } = setup(t);
    const first = panel(), second = panel();
    const closeFirst = openGameModal(first.node);
    const closeSecond = openGameModal(second.node);
    closeFirst();
    assert.equal(hasGameModal(), true);
    assert.equal(second.node.hidden, false);
    closeSecond();
    assert.equal(hasGameModal(), false);
});

test('Escapeでは閉じず、キー入力は遮断される', async t => {
    const { panel } = setup(t);
    const { node, button } = panel();
    const close = openGameModal(node, { allowPanelKeys: false });
    const event = await button.emit('keydown', { key: 'Escape' });
    assert.equal(event.defaultPrevented, true);
    assert.equal(hasGameModal(), true);
    close();
});
