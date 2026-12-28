import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/cardDetail.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('選択Stepを詳細へ渡し、action前のcloseと背景・購読の復帰を一度だけ行う', async t => {
            const { installDom } = await import('../../helpers/dom.js'); const { root, document } = installDom(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
            const calls = [], sourceCard = document.createElement('div'); sourceCard.dataset.selectedStep = '2'; root.append(sourceCard);
            const previous = document.createElement('div'); previous.inert = true; root.append(previous);
            const { showCardDetail } = await loadOrchestrator(t, source, {
                './paintingImages.js': { releasePaintings: () => calls.push('images') },
                '../cardIcons.js': { releasePaintingIcons: () => calls.push('icons') },
                '../ui/gameModal.js': { hasGameModal: () => false },
                './cardActions.js': { cardActionButton: action => { const b = document.createElement('button'); b.addEventListener('click', action.run); return b; } },
            });
            let detail;
            detail = showCardDetail({ root, label: 'Card', source: sourceCard, onClose: () => calls.push('close'),
                createDetail(step) { assert.equal(step, 2); const slot = document.createElement('div'), face = document.createElement('div'), actions = document.createElement('div');
                    face.className = 'PaintingCard'; actions.className = 'GameCardActions'; slot.append(face, actions); return slot; },
                actions: () => [{ id: 'acquire', enabled: true, run() { assert.equal(detail.isOpen, false); calls.push('action'); } }],
            });
            assert.equal(sourceCard.inert, true); assert.equal(detail.element.getAttribute('aria-modal'), 'true');
            await detail.element.querySelector('.GameCardActions').children[0].click();
            detail.close(); assert.deepEqual(calls, ['images', 'icons', 'close', 'action']);
            assert.equal(sourceCard.inert, false); assert.equal(previous.inert, true); assert.equal(detail.element.parentNode, null);
            for (const type of ['keydown', 'keypress', 'keyup']) assert.equal(document.listeners.get(type).length, 0);
        });
    }
});
