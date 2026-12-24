import { translatedButton } from './translatedButton.js';
import { createElement, makeInert } from '../ui/dom.js';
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
export function createGalleryViewer(screen, records, definitions) {
    let zoom, inspection, zoomMotion, zoomFrame, zoomSource, zoomControls;
    const controller = new AbortController();
    let restoreBackground;
    window.addEventListener('resize', () => zoomMotion?.finish(), { signal: controller.signal });
    function closeZoom() {
        zoomMotion?.cancel(); zoomMotion = null;
        inspection?.close(); inspection = null;
        if (zoom) { releasePaintings(zoom); zoom.remove(); zoom = null; }
        restoreBackground?.();
        restoreBackground = undefined;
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
                const slot = createElement('div', 'GameCardSlot'), component = new Card(id);
                component.setPresentation('gallery', { x: 0, y: 0, angle: 0 });
                component.setFace(definitions[id], step, selectedStep, () => {});
                slot.append(component.element, createElement('div', 'GameCardActions')); return slot;
            },
        });
    }
    function enlarge(id, step, source) {
        closeZoom();
        restoreBackground = makeInert(screen.children);
        zoom = createElement('div', 'GalleryZoom texture-scrim'); zoom.setAttribute('role', 'dialog'); zoom.setAttribute('aria-modal', 'true');
        bindAttribute(zoom, 'aria-label', () => cardName(id));
        const frame = createElement('div', 'GalleryCard GalleryZoomFrame texture-graded'); frame.dataset.grade = id[0];
        const exhibit = createElement('div', 'GalleryExhibit texture-unpainted');
        const frameSurface = framedArtwork(id, step);
        frameSurface.querySelector('.PaintingArtwork').classList.add('GalleryZoomArtwork');
        const plaques = createElement('div', 'GalleryZoomPlaques');
        const statistics = createElement('div', 'GalleryStatistics texture-paper-message texture-fine-outline');
        achievementRates(records, id).forEach(([numerator, denominator], index) => {
            const row = createElement('div', 'GalleryStatistic');
            const label = createElement('span', '');
            bindText(label, () => gameText(['acquisitionRate', 'shippingRate', 'completionRate'][index]));
            const value = createElement('span', 'GalleryStatisticValue'); value.textContent = formatRate(numerator, denominator);
            row.append(label, value); statistics.append(row);
        });
        plaques.append(galleryCertificate(id, step), statistics);
        exhibit.append(frameSurface, plaques); frame.append(exhibit);
        const imageViewport = createElement('div', 'GalleryZoomViewport'); imageViewport.append(frame);
        const controls = createElement('div', 'GalleryZoomControls');
        controls.append(translatedButton('galleryCard', () => inspect(id, step, source)), translatedButton('galleryBack', shrink));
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
