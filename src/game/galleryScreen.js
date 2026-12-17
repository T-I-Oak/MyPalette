import { framedArtwork, galleryCertificate } from './galleryArtwork.js';
import { createGalleryViewer } from './galleryViewer.js';
import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { releasePaintings } from './paintingImages.js';
import { createGalleryScroll } from './galleryScroll.js';
import { loadGallerySize, saveGallerySize } from './gallerySizePreferences.js';
import './galleryScreen.css';

const WALL_HEIGHT_RATIO = .78;
const CEILING_HEIGHT_RATIO = .12;
const FLOOR_HEIGHT_RATIO = .1;
const ROOM_IMAGE_WIDTH = 1626;
const ROOM_IMAGE_HEIGHT = 912;
const EXHIBIT_SIZES = [
    { id: 'small', label: 'gallerySizeSmall', extraRows: 2, iconColumns: 3 },
    { id: 'medium', label: 'gallerySizeMedium', extraRows: 1, iconColumns: 2 },
    { id: 'large', label: 'gallerySizeLarge', extraRows: 0, iconColumns: 1 },
];

const element = (tag, className) => {
    const node = document.createElement(tag); node.className = className; return node;
};
function button(key, action) {
    const node = element('button', 'Button texture-raised'); node.type = 'button'; node.tabIndex = -1;
    bindText(node, () => gameText(key)); node.addEventListener('click', action); return node;
}
export function createGalleryScreen(root, records, definitions, onExit) {
    const screen = element('section', 'GalleryScreen');
    const title = element('h1', 'GalleryTitle'); bindText(title, () => gameText('gallery'));
    const viewport = element('div', 'GalleryViewport');
    const content = element('div', 'GalleryContent'); viewport.append(content);
    const room = element('div', 'GalleryRoom'); room.setAttribute('aria-hidden', 'true');
    const roomTrack = element('div', 'GalleryRoomTrack'); room.append(roomTrack);
    const footer = element('footer', 'GalleryFooter');
    const sizeGroup = element('div', 'GallerySizeGroup');
    sizeGroup.setAttribute('role', 'group');
    bindAttribute(sizeGroup, 'aria-label', () => gameText('gallerySize'));
    const savedSize = loadGallerySize();
    let selectedSize = EXHIBIT_SIZES.find(size => size.id === savedSize);
    const sizeStatus = element('p', 'GallerySizeStatus');
    sizeStatus.setAttribute('role', 'status');
    sizeStatus.hidden = true;
    bindText(sizeStatus, () => sizeStatus.hidden ? '' : gameText('settingsSaveFailed'));
    const sizeButtons = EXHIBIT_SIZES.map(size => {
        const { label, iconColumns } = size;
        const choice = element('button', 'Button texture-raised GallerySizeButton');
        choice.type = 'button';
        choice.tabIndex = -1;
        bindAttribute(choice, 'aria-label', () => gameText(label));
        choice.setAttribute('aria-pressed', String(size === selectedSize));
        choice.classList.toggle('state-selected', size === selectedSize);
        const icon = element('span', 'GallerySizeIcon');
        icon.setAttribute('aria-hidden', 'true');
        icon.style.setProperty('--gallery-size-icon-columns', iconColumns);
        for (let cell = 0; cell < iconColumns ** 2; cell++) icon.append(element('span', ''));
        choice.append(icon);
        choice.addEventListener('click', () => {
            if (size === selectedSize) return;
            try {
                saveGallerySize(size.id);
            } catch {
                sizeStatus.hidden = false;
                sizeStatus.textContent = gameText('settingsSaveFailed');
                return;
            }
            sizeStatus.hidden = true;
            sizeStatus.textContent = '';
            selectedSize = size;
            sizeButtons.forEach((node, position) => {
                const selected = EXHIBIT_SIZES[position] === size;
                node.setAttribute('aria-pressed', String(selected));
                node.classList.toggle('state-selected', selected);
            });
            refreshLayout();
        });
        return choice;
    });
    sizeGroup.append(...sizeButtons);
    footer.append(sizeStatus, sizeGroup, button('galleryReturn', onExit));
    screen.append(room, title, viewport, footer); root.append(screen);
    const controller = new AbortController();
    function syncBackground() { roomTrack.style.transform = `translateX(${-viewport.scrollLeft}px)`; }
    viewport.addEventListener('scroll', syncBackground, { signal: controller.signal, passive: true });
    const viewer = createGalleryViewer(screen, records, definitions);
    for (const id of Object.keys(records.cards).sort()) {
        const step = records.cards[id];
        const card = element('article', 'GalleryCard'); card.dataset.cardId = id; card.dataset.grade = id[0];
        const surface = element('button', 'GalleryExhibit'); surface.type = 'button'; surface.tabIndex = -1;
        surface.dataset.selectedStep = String(step); bindAttribute(surface, 'aria-label', () => cardName(id));
        const frame = framedArtwork(id, step);
        surface.append(frame, galleryCertificate(id, step)); surface.addEventListener('click', () => viewer.open(id, step, surface));
        card.append(surface); content.append(card);
    }
    const bar = createGalleryScroll(viewport, content); screen.insertBefore(bar.controls, footer);
    function refreshLayout() {
        const wallHeight = viewport.clientHeight * WALL_HEIGHT_RATIO;
        const style = getComputedStyle(content);
        const rowGap = parseFloat(style.rowGap);
        const aspectRatio = parseFloat(style.getPropertyValue('--gallery-card-aspect-ratio'));
        const availableWidth = Math.max(0, viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
        const maxExhibitHeight = Math.min(availableWidth / aspectRatio, wallHeight);
        const fittingRows = maxExhibitHeight > 0 ? Math.floor((wallHeight + rowGap) / (maxExhibitHeight + rowGap)) : 0;
        const rows = Math.max(2, fittingRows) + selectedSize.extraRows;
        const rowHeight = Math.max(0, (wallHeight - (rows - 1) * rowGap) / rows);
        content.style.setProperty('--gallery-rows', rows);
        content.style.setProperty('--gallery-card-width', `${Math.min(rowHeight * aspectRatio, availableWidth)}px`);
        content.style.setProperty('--gallery-floor-height', `${viewport.clientHeight * FLOOR_HEIGHT_RATIO}px`);
        content.style.setProperty('--gallery-ceiling-height', `${viewport.clientHeight * CEILING_HEIGHT_RATIO}px`);
        const tileWidth = Math.ceil(screen.clientHeight * ROOM_IMAGE_WIDTH / ROOM_IMAGE_HEIGHT);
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
    }
    const observer = new ResizeObserver(refreshLayout);
    observer.observe(screen); observer.observe(viewport); observer.observe(content);
    return { element: screen, dispose() {
        viewer.dispose(); controller.abort(); observer.disconnect(); bar.dispose(); releasePaintings(screen); screen.remove();
    } };
}
