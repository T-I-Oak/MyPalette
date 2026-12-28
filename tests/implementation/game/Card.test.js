import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/Card.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('単独カードのStep選択・完成面・裏面をDOMへ反映する', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { Card } = await import('/MyPalette/src/game/Card.js');
                const { cards } = await (await fetch('/MyPalette/data/cards.json')).json();
                const card = new Card('A01'), selected = []; document.body.append(card.element);
                card.setPresentation('hand', { x: 3, y: 4, angle: 5 });
                card.setFace(cards.find(c => c.id === 'A01'), 0, 1, value => selected.push(value));
                const current = card.element.querySelector('[aria-current="step"]').textContent;
                card.element.querySelectorAll('[role="tab"]')[2].click();
                const inspected = card.element.dataset.selectedStep;
                card.setFace(cards.find(c => c.id === 'A01'), 3, 3, value => selected.push(value));
                const done = card.element.querySelectorAll('[role="tab"]').length;
                const certificate = Boolean(card.element.querySelector('.PaintingCompletion'));
                card.setBack();
                return { selected, current, inspected, done, certificate, hidden: card.element.getAttribute('aria-hidden'), back: Boolean(card.element.querySelector('.PaintingBack')) };
            });
            assert.deepEqual(result, { selected: [1, 2, 3], current: 'Step 0', inspected: '2', done: 4, certificate: true, hidden: 'true', back: true });
        });
    }
});
