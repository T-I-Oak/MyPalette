import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { Card } from './Card.js';
import { showCardDetail } from './cardDetail.js';
import { releasePaintings } from './paintingImages.js';
import { achievementRates, formatRate } from './personalRecords.js';
import { framedArtwork, galleryCertificate } from './galleryArtwork.js';
import { animateGalleryZoom } from './galleryZoomMotion.js';
import './galleryScreen.css';
const element = (tag, className) => { const node = document.createElement(tag); node.className = className; return node; };
function button(key, action) {
    const node = element('button', 'Button texture-raised'); node.type = 'button'; node.tabIndex = -1;
    bindText(node, () => gameText(key)); node.addEventListener('click', action); return node;
}
export function createGalleryViewer(screen, records, definitions) {
    let zoom, inspection, zoomMotion, zoomFrame, zoomSource, zoomControls;
    const controller = new AbortController();
    let background = [];
    window.addEventListener('resize', () => zoomMotion?.finish(), { signal: controller.signal });
    function closeZoom() {
        zoomMotion?.cancel(); zoomMotion = null;
        inspection?.close(); inspection = null;
        if (zoom) { releasePaintings(zoom); zoom.remove(); zoom = null; }
        for (const [node, inert] of background) node.inert = inert;
        background = [];
    }
    function shrink() {
        if (!zoom || zoomControls.inert) return;
        zoomControls.inert = true; zoom.dataset.motion = 'closing';
        zoomMotion = animateGalleryZoom(zoomFrame, zoomSource, {
            closing: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, onFinish: closeZoom,
        });
    }
    function inspect(id, step, source) {
        inspection = showCardDetail({ root: screen, label: () => cardName(id), source,
            actions: () => [], onClose() { inspection = null; },
            createDetail(selectedStep) {
                const slot = element('div', 'GameCardSlot'), component = new Card(id);
                component.setPresentation('gallery', { x: 0, y: 0, angle: 0 });
                component.setFace(definitions[id], step, selectedStep, () => {});
                slot.append(component.element, element('div', 'GameCardActions')); return slot;
            },
        });
    }
    function enlarge(id, step, source) {
        closeZoom();
        background = [...screen.children].map(node => [node, node.inert]);
        for (const [node] of background) node.inert = true;
        zoom = element('div', 'GalleryZoom texture-scrim'); zoom.setAttribute('role', 'dialog'); zoom.setAttribute('aria-modal', 'true');
        bindAttribute(zoom, 'aria-label', () => cardName(id));
        const frame = element('div', 'GalleryCard GalleryZoomFrame'); frame.dataset.grade = id[0];
        const exhibit = element('div', 'GalleryExhibit');
        const frameSurface = framedArtwork(id, step);
        frameSurface.querySelector('.PaintingArtwork').classList.add('GalleryZoomArtwork');
        const plaques = element('div', 'GalleryZoomPlaques');
        const statistics = element('div', 'GalleryStatistics texture-paper');
        achievementRates(records, id).forEach(([numerator, denominator], index) => {
            const row = element('div', 'GalleryStatistic');
            const label = element('span', 'GalleryStatisticLabel');
            bindText(label, () => gameText(['acquisitionRate', 'shippingRate', 'completionRate'][index]));
            const value = element('span', 'GalleryStatisticValue'); value.textContent = formatRate(numerator, denominator);
            row.append(label, value); statistics.append(row);
        });
        plaques.append(galleryCertificate(id, step), statistics);
        exhibit.append(frameSurface, plaques); frame.append(exhibit);
        const imageViewport = element('div', 'GalleryZoomViewport'); imageViewport.append(frame);
        const controls = element('div', 'GalleryZoomControls');
        controls.append(button('galleryCard', () => inspect(id, step, source)), button('galleryBack', shrink));
        zoom.append(imageViewport, controls); screen.append(zoom);
        frame.setAttribute('role', 'button'); frame.tabIndex = -1;
        bindAttribute(frame, 'aria-label', () => `${cardName(id)}・${gameText('galleryCard')}`);
        zoom.addEventListener('click', event => {
            event.stopPropagation();
            if (controls.inert || event.target.closest('button')) return;
            if (frame.contains(event.target)) inspect(id, step, source);
            else shrink();
        });
        zoomFrame = frame; zoomSource = source; zoomControls = controls;
        controls.inert = true; zoom.dataset.motion = 'opening';
        zoomMotion = animateGalleryZoom(frame, zoomSource, {
            reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
            onFinish() { controls.inert = false; delete zoom.dataset.motion; },
        });
    }
    return { open: enlarge, close: closeZoom, dispose() { closeZoom(); controller.abort(); } };
}
