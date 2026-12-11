import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { Card } from './Card.js';
import { showCardDetail } from './cardDetail.js';
import { bindPainting, releasePaintings } from './paintingImages.js';
import { artworkLayers, artworkMask } from './paintingArtwork.js';
import { paintingCertificate } from './paintingCertificate.js';
import { createGalleryScroll } from './galleryScroll.js';
import { animateGalleryZoom } from './galleryZoomMotion.js';
import './galleryScreen.css';

const element = (tag, className) => {
    const node = document.createElement(tag); node.className = className; return node;
};
function button(key, action) {
    const node = element('button', 'Button texture-raised'); node.type = 'button'; node.tabIndex = -1;
    bindText(node, () => gameText(key)); node.addEventListener('click', action); return node;
}
function artwork(id, step) {
    const art = element('div', 'PaintingArtwork');
    art.style.setProperty('--painting-mask', artworkMask.css);
    art.classList.toggle('state-incomplete', step < 3);
    for (const layer of artworkLayers(step)) {
        const image = element('img', 'PaintingImage'); image.alt = ''; image.draggable = false;
        bindPainting(image, id, layer.step); image.classList.toggle('state-masked', layer.masked); art.append(image);
    }
    return art;
}

function framedArtwork(id, step) {
    const frame = element('div', 'GalleryFrame texture-beveled-frame');
    for (const side of ['top', 'right', 'bottom', 'left']) {
        const edge = element('span', 'FrameEdge'); edge.dataset.edge = side;
        edge.setAttribute('aria-hidden', 'true'); frame.append(edge);
    }
    frame.append(artwork(id, step)); return frame;
}

function galleryCertificate(id, step) {
    const certificate = paintingCertificate(id);
    if (step === 3) {
        const ribbon = element('img', 'GalleryCompletionRibbon');
        ribbon.src = `${import.meta.env.BASE_URL}assets/gallery/completion-ribbon.png`;
        ribbon.alt = ''; ribbon.draggable = false; ribbon.setAttribute('aria-hidden', 'true');
        certificate.append(ribbon);
    }
    return certificate;
}

export function createGalleryScreen(root, records, definitions, onExit) {
    const screen = element('section', 'GalleryScreen');
    const title = element('h1', 'GalleryTitle'); bindText(title, () => gameText('gallery'));
    const viewport = element('div', 'GalleryViewport');
    const content = element('div', 'GalleryContent'); viewport.append(content);
    const room = element('div', 'GalleryRoom'); room.setAttribute('aria-hidden', 'true');
    const roomTrack = element('div', 'GalleryRoomTrack'); room.append(roomTrack);
    const footer = element('footer', 'GalleryFooter'); footer.append(button('galleryReturn', onExit));
    screen.append(room, title, viewport, footer); root.append(screen);
    const controller = new AbortController();
    function syncBackground() { roomTrack.style.transform = `translateX(${-viewport.scrollLeft}px)`; }
    viewport.addEventListener('scroll', syncBackground, { signal: controller.signal, passive: true });
    let zoom, inspection, zoomMotion, zoomFrame, zoomSource, zoomControls;
    window.addEventListener('resize', () => zoomMotion?.finish(), { signal: controller.signal });
    function closeZoom() {
        zoomMotion?.cancel(); zoomMotion = null;
        inspection?.close(); inspection = null;
        if (zoom) { releasePaintings(zoom); zoom.remove(); zoom = null; }
        viewport.inert = false; footer.inert = false;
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
        closeZoom(); viewport.inert = true; footer.inert = true;
        zoom = element('div', 'GalleryZoom texture-scrim'); zoom.setAttribute('role', 'dialog'); zoom.setAttribute('aria-modal', 'true');
        bindAttribute(zoom, 'aria-label', () => cardName(id));
        const frame = element('div', 'GalleryCard GalleryZoomFrame'); frame.dataset.grade = id[0];
        const exhibit = element('div', 'GalleryExhibit');
        const frameSurface = framedArtwork(id, step);
        frameSurface.querySelector('.PaintingArtwork').classList.add('GalleryZoomArtwork');
        exhibit.append(frameSurface, galleryCertificate(id, step)); frame.append(exhibit);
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
        zoomFrame = frame; zoomSource = source.parentElement; zoomControls = controls;
        controls.inert = true; zoom.dataset.motion = 'opening';
        zoomMotion = animateGalleryZoom(frame, zoomSource, {
            reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
            onFinish() { controls.inert = false; delete zoom.dataset.motion; },
        });
    }
    for (const id of Object.keys(records.cards).sort()) {
        const step = records.cards[id];
        const card = element('article', 'GalleryCard'); card.dataset.cardId = id; card.dataset.grade = id[0];
        const surface = element('button', 'GalleryExhibit'); surface.type = 'button'; surface.tabIndex = -1;
        surface.dataset.selectedStep = String(step); bindAttribute(surface, 'aria-label', () => cardName(id));
        const frame = framedArtwork(id, step);
        surface.append(frame, galleryCertificate(id, step)); surface.addEventListener('click', () => enlarge(id, step, surface));
        card.append(surface); content.append(card);
    }
    const bar = createGalleryScroll(viewport, content); screen.insertBefore(bar.controls, footer);
    const observer = new ResizeObserver(() => {
        const wallHeight = viewport.clientHeight * .78;
        const rows = Math.max(1, Math.min(3, Math.floor(wallHeight / 230)));
        content.style.setProperty('--gallery-rows', rows);
        content.style.setProperty('--gallery-floor-height', `${viewport.clientHeight * .1}px`);
        content.style.setProperty('--gallery-ceiling-height', `${viewport.clientHeight * .12}px`);
        const tileWidth = Math.ceil(screen.clientHeight * 1626 / 912);
        room.style.setProperty('--gallery-tile-width', `${tileWidth}px`);
        const count = Math.ceil((content.scrollWidth + screen.clientWidth) / tileWidth);
        if (Number.isFinite(count) && count !== roomTrack.children.length) {
            roomTrack.replaceChildren(...Array.from({ length: count }, () => {
                const image = element('img', 'GalleryRoomTile'); image.alt = ''; image.draggable = false;
                image.src = `${import.meta.env.BASE_URL}assets/gallery/exhibition-room.png`; return image;
            }));
        }
        syncBackground();
        bar.refresh();
    }); observer.observe(screen); observer.observe(viewport); observer.observe(content);
    return { element: screen, dispose() {
        closeZoom(); controller.abort(); observer.disconnect(); bar.dispose(); releasePaintings(screen); screen.remove();
    } };
}
