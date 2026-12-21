import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from '../../helpers/dom.js';
import { createElement, makeInert } from '../../../src/ui/dom.js';

test('createElementはタグとクラスを持つ要素を作る', t => {
    installDom(t);
    const node = createElement('section', 'Panel texture-paper');
    assert.equal(node.tagName, 'SECTION');
    assert.equal(node.className, 'Panel texture-paper');
});

test('makeInertは対象をinertにし、解除で元の状態へ戻す', t => {
    const { document } = installDom(t);
    const plain = document.createElement('div');
    const already = document.createElement('div'); already.inert = true;
    const restore = makeInert([plain, already]);
    assert.equal(plain.inert, true);
    assert.equal(already.inert, true);
    restore();
    assert.equal(plain.inert, false);
    assert.equal(already.inert, true);
});
