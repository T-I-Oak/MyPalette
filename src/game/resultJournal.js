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

function element(tag, className) { const node = document.createElement(tag); node.className = className; return node; }
export function createResultJournal(root, result, onExit) {
    const panel = element('section', 'ResultJournal');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    bindAttribute(panel, 'aria-label', () => gameText('journal'));
    const body = element('div', 'JournalBody'), viewport = element('div', 'JournalViewport texture-journal-page');
    const content = element('div', 'JournalContent'); viewport.append(content); body.append(viewport);
    const cover = createResultCover(result); content.append(cover.element);
    const recap = element('div', 'JournalRecap'); content.append(recap);
    const representatives = new Set((result.representativePaintings ?? []).map(card => card.id));
    let inspection;
    function inspect(card, source) {
        inspection?.close();
        inspection = showCardDetail({ root: document.body, label: () => cardName(card.id), source, actions: () => [], onClose() {},
            createDetail(selectedStep) {
                const slot = element('div', 'GameCardSlot'), component = new Card(card.id);
                component.setPresentation('journal', { x: 0, y: 0, angle: 0 });
                component.setFace(result.definitions[card.id], card.step, Number.isFinite(selectedStep) ? selectedStep : card.step, () => {});
                slot.append(component.element, element('div', 'GameCardActions')); return slot;
            },
        });
    }
    for (const day of journalDays(result.journal, result.day)) {
        const section = element('section', 'JournalDay'), heading = element('h2', '');
        bindText(heading, () => gameText('journalDay', { day: day.day })); section.append(heading);
        for (const event of day.events) {
            const row = element('div', 'JournalEvent'), label = element('p', '');
            let thumbnail;
            if (event.card) {
                thumbnail = element('button', 'JournalThumbnail'); thumbnail.type = 'button'; thumbnail.tabIndex = -1;
                thumbnail.dataset.selectedStep = event.card.step;
                bindAttribute(thumbnail, 'aria-label', () => cardName(event.card.id));
                const artwork = element('div', 'PaintingArtwork');
                artwork.style.setProperty('--painting-mask', artworkMask.css);
                artwork.classList.toggle('state-incomplete', event.card.step < 3);
                for (const layer of artworkLayers(event.card.step)) {
                    const image = element('img', 'PaintingImage'); image.alt = ''; image.draggable = false;
                    bindPainting(image, event.card.id, layer.step);
                    image.classList.toggle('state-masked', layer.masked); artwork.append(image);
                }
                thumbnail.append(artwork);
                thumbnail.addEventListener('click', () => inspect(event.card, thumbnail));
            } else {
                thumbnail = element('img', 'JournalEventIcon'); thumbnail.alt = ''; thumbnail.draggable = false;
                thumbnail.src = `${import.meta.env.BASE_URL}assets/${event.kind === 'credit' ? 'icons/icon-credit.webp' : 'my-palette-logo.png'}`;
            }
            const text = element('span', 'JournalEventText');
            bindText(text, () => gameText(journalEventKey(event), { name: event.card ? cardName(event.card.id) : '', count: event.value }));
            label.append(text);
            if (event.card && representatives.has(event.card.id)) {
                const badge = element('span', 'JournalRepresentative texture-journal-representative');
                bindText(badge, () => gameText('representativePaintings'));
                label.append(badge);
            }
            row.append(thumbnail, label); section.append(row);
        }
        recap.append(section);
    }
    const bar = createScrollBar(viewport, content, { trackTexture: 'texture-journal-track', thumbTexture: 'texture-journal-thumb' });
    const controls = element('div', 'JournalScrollControls'), up = element('button', 'JournalScrollArrow'), down = element('button', 'JournalScrollArrow');
    up.textContent = '▲'; down.textContent = '▼'; up.type = down.type = 'button'; up.tabIndex = down.tabIndex = -1;
    bindAttribute(up, 'aria-label', () => gameText('journalScrollUp')); bindAttribute(down, 'aria-label', () => gameText('journalScrollDown'));
    up.addEventListener('click', () => { viewport.scrollTop -= viewport.clientHeight * .8; });
    down.addEventListener('click', () => { viewport.scrollTop += viewport.clientHeight * .8; });
    controls.append(up, bar.element, down); body.append(controls);
    const footer = element('div', 'JournalActions'), share = element('button', 'Button texture-raised'), exit = element('button', 'Button texture-raised');
    share.type = exit.type = 'button'; share.tabIndex = exit.tabIndex = -1; share.disabled = true;
    bindText(share, () => gameText('journalShare')); bindText(exit, () => gameText('journalExit'));
    exit.addEventListener('click', onExit); footer.append(share, exit); panel.append(body, footer);
    const status = element('p', 'ResultShareStatus texture-share-status'); status.setAttribute('role', 'status'); panel.append(status);
    const sharing = createResultShare(result, cover, share, status);
    return { panel, cover, viewport, refresh() { cover.draw(); bar.refresh(); sharing.refresh(); },
        dispose() { sharing.dispose(); releasePaintings(panel); inspection?.close(); bar.dispose(); cover.dispose(); releasePaintingIcons(panel); panel.remove(); } };
}
