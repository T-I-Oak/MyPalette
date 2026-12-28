import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url)));

        await t.test('renderer consumes events once and releases only the expired toast, then all resources on disposal', async t => {
            const { root, document } = installDom(t), released = [];
            t.mock.timers.enable({ apis: ['setTimeout'] });
            t.mock.method(globalThis, 'matchMedia', () => ({ matches: true }));
            const { createEffectNotices } = await loadOrchestrator(t, new URL('../../../src/game/effectNotices.js', import.meta.url), {
                '../cardIcons.js': {
                    effectBody: () => document.createElement('div'), releasePaintingIcons: node => released.push(node),
                },
                './paintingBlock.js': { paintingBlock: (_kind, body) => { const node = document.createElement('div'); node.append(body); return node; } },
                './cardMessages.js': { cardMessages: () => ({ effectNoticeTitle: '獲得効果', play: '着手時' }) },
            });
            root.ownerDocument = document;
            const notices = createEffectNotices(root);
            t.after(() => notices.dispose());
            const state = { effectNotices: [{ id: 1, timing: 'play', effects: [] }] };
            notices.sync(state, false); assert.equal(state.effectNotices.length, 0);
            const first = document.body.querySelector('.EffectNoticeGroup');
            t.mock.timers.tick(1000);
            state.effectNotices.push({ id: 2, timing: 'play', effects: [] });
            notices.sync(state, false); notices.sync(state, false);
            root.replaceChildren();
            assert.deepEqual(released, [first]);
            assert.equal(document.body.querySelectorAll('.EffectNotice').length, 1);
            const second = document.body.querySelector('.EffectNoticeGroup');
            t.mock.timers.tick(2000);
            assert.deepEqual(released, [first]);
            notices.dispose(); const groups = [first, second]; assert.deepEqual(released, groups);
            assert.equal(document.body.querySelector('.EffectNoticeLayer'), null);
            t.mock.timers.tick(5000); assert.deepEqual(released, groups);
            const next = createEffectNotices(root); next.sync({ effectNotices: [] }, false);
            assert.equal(document.body.querySelectorAll('.EffectNotice').length, 0);
            next.dispose();
        });

    },
});
