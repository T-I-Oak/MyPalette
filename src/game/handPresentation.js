import { bindText, bindAttribute } from '../ui/localization.js';
import { layoutHand, handActionPosition, handMetrics } from './handLayout.js';
import './hand.css';
import { paintingIcons, releasePaintingIcons } from '../cardIcons.js';
import { cardMessages } from './cardMessages.js';

export function createHandPresentation(area, host, scene) {
    host.classList.add('HandArea');
    area.fixedLayer.querySelector('.LayoutAreaName').hidden = true;
    const controls = document.createElement('div');
    controls.className = 'HandFixedActions';
    area.canvas.closest('.LayoutContent').append(controls);
    const selectionNotice = document.createElement('div'); selectionNotice.className = 'HandSelectionNotice Surface texture-paper texture-bordered';
    selectionNotice.setAttribute('role', 'status'); selectionNotice.hidden = true;
    area.canvas.closest('.LayoutContent').append(selectionNotice);
    let cards = [];
    const actions = new Map();

    function follow() {
        if (!scene.model) return;
        const frame = area.layoutFrame;
        if (!selectionNotice.hidden) {
            const origin = area.canvas.closest('.LayoutContent').getBoundingClientRect();
            const artworks = scene.display.hand.map(card => scene.component(card.id).element.querySelector('.PaintingArtwork').getBoundingClientRect());
            const centerY = artworks.reduce((sum, rect) => sum + rect.top + rect.height / 2, 0) / artworks.length;
            selectionNotice.style.top = `${centerY - origin.top}px`;
        }
        Object.assign(selectionNotice.style, {
            left: `${frame.rect.x + frame.rect.width / 2}px`,
            maxWidth: `${Math.max(1, frame.rect.width / frame.fixedScale - 24)}px`,
            transform: `translate(-50%, -50%) scale(${frame.fixedScale})`,
        });
        controls.style.transform = `scale(${frame.fixedScale})`;
        controls.inert = scene.busy;
        const handIds = new Set(scene.display.hand.map(card => card.id));
        for (const [id, action] of actions) {
            const record = scene.model.get(id);
            if (!handIds.has(id)) {
                action.remove(); actions.delete(id); continue;
            }
            action.hidden = record.area !== 'hand';
            const position = handActionPosition(record.pose.matrix, frame, area.bottomRightOffset.y);
            action.style.left = `${position.x}px`;
            action.style.top = `${position.y}px`;
            action.style.zIndex = String(record.pose.z);
        }
    }
    function update() {
        const frame = area.layoutFrame;
        const slots = layoutHand(area.logicalWidth, area.logicalHeight, cards.length);
        for (const [index, card] of cards.entries()) {
            const slot = slots[index];
            card.style.left = `${slot.x}px`;
            card.style.top = `${slot.y}px`;
            const interval = slots.length > 1 ? slots[1].x - slots[0].x : handMetrics.envelopeWidth;
            actions.get(card.dataset.cardId).style.maxWidth = `${Math.max(1, interval * frame.scale / frame.fixedScale - 4)}px`;
        }
        follow();
    }
    return {
        present(section, state, waiting = false) {
            const request = state.pending;
            selectionNotice.hidden = waiting || request?.effectType !== 'changeCardStep';
            releasePaintingIcons(selectionNotice);
            selectionNotice.replaceChildren();
            if (!selectionNotice.hidden) {
                const icon = paintingIcons([request.effect], 'effect');
                const before = document.createElement('span'), after = document.createElement('span');
                bindText(before, () => cardMessages().selectHandCard);
                bindText(after, () => cardMessages().applyHandEffect);
                selectionNotice.append(before, icon, after);
                bindAttribute(selectionNotice, 'aria-label', () => cardMessages().describeEffect(request.effect));
            }
            cards = [...section.querySelectorAll('.GameHandCards > .GameCardSlot')]
                .filter(card => card.querySelector('.GameCardActions').childElementCount);
            for (const card of cards) {
                const id = card.dataset.cardId, action = card.querySelector('.GameCardActions');
                action.dataset.cardId = id;
                actions.set(id, action);
                controls.append(action);
                host.append(card);
            }
            section.remove();
            update();
        },
        update, follow,
        clear() {
            cards = [];
            actions.clear(); controls.replaceChildren();
            releasePaintingIcons(selectionNotice);
            selectionNotice.hidden = true;
        },
        dispose() { controls.remove(); releasePaintingIcons(selectionNotice); selectionNotice.remove(); },
    };
}
