import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { createElement, createButton, makeInert } = await import("../../../src/ui/dom.js");

        await t.test('createElementはタグとクラスを持つ要素を作る', t => {
            installDom(t);
            const node = createElement('section', 'Panel texture-paper');
            assert.equal(node.tagName, 'SECTION');
            assert.equal(node.className, 'Panel texture-paper');
        });

        await t.test('makeInertは対象をinertにし、解除で元の状態へ戻す', t => {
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

        await t.test('createElement preserves omitted, empty, numeric and literal text', t => {
            installDom(t);
            for (const value of [undefined, '', 0, '<b>literal</b>']) {
                const node = createElement('span', undefined, value);
                assert.equal(node.textContent, value === undefined ? '' : String(value));
                assert.equal(node.children.length, 0);
            }
        });
        await t.test('createButton preserves attributes and click handling', async t => {
            installDom(t); let clicks = 0;
            const node = createButton('Run', () => clicks++, false, 'Custom');
            assert.equal(node.type, 'button'); assert.equal(node.tabIndex, -1);
            assert.equal(node.className, 'Custom'); assert.equal(node.textContent, 'Run');
            await node.click(); assert.equal(clicks, 1);
            assert.equal(createButton('Disabled', () => {}, true).disabled, true);
        });
    },
});
