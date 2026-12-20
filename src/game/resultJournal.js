import { createElement } from '../ui/dom.js';
import { bindPainting, releasePaintings } from './paintingImages.js';
import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { journalEventKey, journalDays } from './runJournal.js';
import { createResultCover } from './resultCover.js';
import { createScrollBar } from '../ui/scrollBar.js';
import { showCardDetail } from './cardDetail.js';
import { Card } from './Card.js';
import { releasePaintingIcons } from '../cardIcons.js';
import { artworkLayers, artworkMask } from './paintingArtwork.js';
import { createResultShare } from './resultShare.js';

export function createResultJournal(root, result, onExit) {
    const panel = createElement('section', 'ResultJournal');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    bindAttribute(panel, 'aria-label', () => gameText('journal'));
    const body = createElement('div', 'JournalBody'), viewport = createElement('div', 'JournalViewport texture-journal-page');
    const content = createElement('div', 'JournalContent'); viewport.append(content); body.append(viewport);
    const cover = createResultCover(result); content.append(cover.element);
    const recap = createElement('div', 'JournalRecap'); content.append(recap);
    const representatives = new Set(result.representativePaintings.map(card => card.id));
    let inspection;
    function inspect(card, source) {
        inspection?.close();
        inspection = showCardDetail({ root: document.body, label: () => cardName(card.id), source, actions: () => [], onClose() {},
            createDetail(selectedStep) {
                const slot = createElement('div', 'GameCardSlot'), component = new Card(card.id);
                component.setPresentation('journal', { x: 0, y: 0, angle: 0 });
                component.setFace(result.definitions[card.id], card.step, selectedStep, () => {});
                slot.append(component.element, createElement('div', 'GameCardActions')); return slot;
            },
        });
    }
    for (const day of journalDays(result.journal, result.day)) {
        const section = createElement('section', 'JournalDay'), heading = createElement('h2', '');
        bindText(heading, () => gameText('journalDay', { day: day.day })); section.append(heading);
        for (const event of day.events) {
            const row = createElement('div', 'JournalEvent'), label = createElement('p', '');
            let thumbnail;
            if (event.card) {
                thumbnail = createElement('button', 'JournalThumbnail'); thumbnail.type = 'button'; thumbnail.tabIndex = -1;
                thumbnail.dataset.selectedStep = event.card.step;
                bindAttribute(thumbnail, 'aria-label', () => cardName(event.card.id));
                const artwork = createElement('div', 'PaintingArtwork');
                artwork.style.setProperty('--painting-mask', artworkMask.css);
                for (const layer of artworkLayers(event.card.step)) {
                    const image = createElement('img', 'PaintingImage'); image.alt = ''; image.draggable = false;
                    bindPainting(image, event.card.id, layer.step);
                    image.classList.toggle('state-masked', layer.masked); artwork.append(image);
                }
                thumbnail.append(artwork);
                thumbnail.addEventListener('click', () => inspect(event.card, thumbnail));
            } else {
                thumbnail = createElement('img', 'JournalEventIcon'); thumbnail.alt = ''; thumbnail.draggable = false;
                thumbnail.src = `${import.meta.env.BASE_URL}assets/${event.kind === 'credit' ? 'icons/icon-credit.webp' : 'my-palette-logo.png'}`;
            }
            const text = createElement('span', 'JournalEventText');
            bindText(text, () => gameText(journalEventKey(event), { name: event.card ? cardName(event.card.id) : '', count: event.value }));
            label.append(text);
            if (event.card && representatives.has(event.card.id)) {
                const badge = createElement('span', 'JournalRepresentative texture-journal-representative');
                bindText(badge, () => gameText('representativePaintings'));
                label.append(badge);
            }
            row.append(thumbnail, label); section.append(row);
        }
        recap.append(section);
    }
    const bar = createScrollBar(viewport, content, {
        compact: true, trackTexture: 'texture-scroll-track', thumbTexture: 'texture-scroll-thumb',
    });
    const controls = createElement('div', 'JournalScrollControls');
    const up = createElement('button', 'ScrollArrow texture-scroll-arrow');
    const down = createElement('button', 'ScrollArrow texture-scroll-arrow');
    up.textContent = '▲'; down.textContent = '▼'; up.type = down.type = 'button'; up.tabIndex = down.tabIndex = -1;
    bindAttribute(up, 'aria-label', () => gameText('journalScrollUp')); bindAttribute(down, 'aria-label', () => gameText('journalScrollDown'));
    up.addEventListener('click', () => { viewport.scrollTop -= viewport.clientHeight * .8; });
    down.addEventListener('click', () => { viewport.scrollTop += viewport.clientHeight * .8; });
    controls.append(up, bar.element, down); body.append(controls);
    const footer = createElement('div', 'JournalActions'), share = createElement('button', 'Button texture-raised'), exit = createElement('button', 'Button texture-raised');
    share.type = exit.type = 'button'; share.tabIndex = exit.tabIndex = -1; share.disabled = true;
    bindText(share, () => gameText('journalShare')); bindText(exit, () => gameText('journalExit'));
    exit.addEventListener('click', onExit); footer.append(share, exit); panel.append(body, footer);
    const status = createElement('p', 'ResultShareStatus texture-share-status'); status.setAttribute('role', 'status'); panel.append(status);
    const sharing = createResultShare(result, cover, share, status);
    return { panel, cover, viewport, refresh() { cover.draw(); bar.refresh(); sharing.refresh(); },
        dispose() { sharing.dispose(); releasePaintings(panel); inspection?.close(); bar.dispose(); cover.dispose(); releasePaintingIcons(panel); panel.remove(); } };
}
