import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { showGameConfirmation } = await import("../../../src/game/confirmation.js");

        function setup(t) {
            const { root, document } = installDom(t);
            const alreadyInert = document.createElement('div'); alreadyInert.inert = true;
            const active = document.createElement('div');
            root.append(alreadyInert, active);
            const answers = [];
            const close = showGameConfirmation(root, 'achievable', 'reroll', accepted => answers.push(accepted));
            const buttons = root.querySelectorAll('button');
            return { root, alreadyInert, active, answers, close, buttons };
        }

        await t.test('表示中は背景をinertにし、closeで元のinert状態へ戻して二重closeでも変えない', t => {
            const s = setup(t);
            assert.deepEqual([s.alreadyInert.inert, s.active.inert], [true, true]);
            assert.equal(s.root.children.length, 3);
            s.close();
            assert.deepEqual([s.alreadyInert.inert, s.active.inert], [true, false]);
            assert.equal(s.root.children.length, 2);
            s.active.inert = true;
            s.close();
            assert.equal(s.active.inert, true);
            assert.deepEqual(s.answers, []);
        });

        await t.test('close後のボタン操作では回答しない', async t => {
            const s = setup(t);
            s.close();
            for (const button of s.buttons) await button.emit('click');
            assert.deepEqual(s.answers, []);
        });

        await t.test('回答ボタンは1回だけ回答し、背景のinertを戻す', async t => {
            const s = setup(t);
            assert.deepEqual(s.buttons.map(button => button.textContent), ['戻る', 'リロールする']);
            await s.buttons[1].click();
            await s.buttons[1].emit('click');
            await s.buttons[0].emit('click');
            assert.deepEqual(s.answers, [true]);
            assert.deepEqual([s.alreadyInert.inert, s.active.inert], [true, false]);
            assert.equal(s.root.children.length, 2);
        });
    },
});
