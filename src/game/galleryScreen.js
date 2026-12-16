import { framedArtwork, galleryCertificate } from './galleryArtwork.js';
import { createGalleryViewer } from './galleryViewer.js';
import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { releasePaintings } from './paintingImages.js';
import { createGalleryScroll } from './galleryScroll.js';
import './galleryScreen.css';

const WALL_HEIGHT_RATIO = .78;
const MIN_WALL_HEIGHT_PER_ROW = 230;
const CEILING_HEIGHT_RATIO = .12;
const FLOOR_HEIGHT_RATIO = .1;
const ROOM_IMAGE_WIDTH = 1626;
const ROOM_IMAGE_HEIGHT = 912;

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
    const footer = element('footer', 'GalleryFooter'); footer.append(button('galleryReturn', onExit));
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
    const observer = new ResizeObserver(() => {
        const wallHeight = viewport.clientHeight * WALL_HEIGHT_RATIO;
        const rows = Math.max(1, Math.min(3, Math.floor(wallHeight / MIN_WALL_HEIGHT_PER_ROW)));
        content.style.setProperty('--gallery-rows', rows);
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
    }); observer.observe(screen); observer.observe(viewport); observer.observe(content);
    return { element: screen, dispose() {
        viewer.dispose(); controller.abort(); observer.disconnect(); bar.dispose(); releasePaintings(screen); screen.remove();
    } };
}
