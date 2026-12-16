import { scrollBarMetrics, scrollForThumb } from '../ui/scrollBar.js';
import { bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';

const ARROW_SCROLL_RATIO = .8;
const DRAG_THRESHOLD_PX = 6;

export function createGalleryScroll(viewport, content) {
    const element = document.createElement('div'); element.className = 'ScrollBar GalleryScroll texture-journal-track';
    const thumb = document.createElement('div'); thumb.className = 'ScrollThumb GalleryThumb texture-journal-thumb'; element.append(thumb);
    const controls = document.createElement('div'); controls.className = 'GalleryScrollControls';
    function arrow(symbol, key, direction) {
        const button = document.createElement('button'); button.className = 'JournalScrollArrow GalleryScrollArrow';
        button.type = 'button'; button.tabIndex = -1; button.textContent = symbol;
        bindAttribute(button, 'aria-label', () => gameText(key));
        button.addEventListener('click', () => { viewport.scrollLeft += direction * viewport.clientWidth * ARROW_SCROLL_RATIO; });
        return button;
    }
    controls.append(arrow('◀', 'galleryScrollLeft', -1), element, arrow('▶', 'galleryScrollRight', 1));
    element.setAttribute('role', 'scrollbar'); element.setAttribute('aria-orientation', 'horizontal'); element.tabIndex = -1;
    bindAttribute(element, 'aria-label', () => gameText('gallery'));
    const controller = new AbortController(), { signal } = controller;
    let drag = null, suppressClick = false;
    const metrics = () => scrollBarMetrics(viewport.clientWidth, viewport.scrollWidth, element.clientWidth, viewport.scrollLeft);
    function refresh() {
        const value = metrics();
        thumb.style.width = `${value.thumbHeight}px`; thumb.style.left = `${value.thumbTop}px`;
        element.setAttribute('aria-valuemin', '0'); element.setAttribute('aria-valuemax', String(value.maxScroll));
        element.setAttribute('aria-valuenow', String(Math.round(viewport.scrollLeft)));
        element.classList.toggle('state-inactive', !value.maxScroll);
    }
    function cancel() {
        const previous = drag; drag = null;
        if (previous?.host.hasPointerCapture(previous.id)) previous.host.releasePointerCapture(previous.id);
    }
    function begin(event, host, bar) {
        if (drag || event.button !== 0 || event.isPrimary === false) return;
        const rect = host.getBoundingClientRect(), scale = rect.width / host.clientWidth;
        const value = metrics();
        if (bar && event.target !== thumb) {
            viewport.scrollLeft = scrollForThumb((event.clientX - rect.left) / scale - value.thumbHeight / 2, value);
            refresh();
        }
        suppressClick = false;
        drag = { id: event.pointerId, host, bar, x: event.clientX, start: viewport.scrollLeft, scale, moved: false };
        // Capture only after dragging, so a stationary tap reaches the exhibition card.
        if (bar) host.setPointerCapture(event.pointerId);
        event.preventDefault();
    }
    function move(event) {
        if (drag?.id !== event.pointerId) return;
        const delta = (event.clientX - drag.x) / drag.scale;
        if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD_PX) return;
        drag.moved = true; suppressClick = true; drag.host.setPointerCapture(event.pointerId);
        const value = metrics();
        viewport.scrollLeft = drag.bar ? drag.start + (value.travel ? delta / value.travel * value.maxScroll : 0) : drag.start - delta;
        refresh(); event.preventDefault();
    }
    for (const [host, bar] of [[viewport, false], [element, true]]) {
        host.addEventListener('pointerdown', event => begin(event, host, bar), { signal });
        host.addEventListener('pointermove', move, { signal });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) host.addEventListener(type, cancel, { signal });
    }
    viewport.addEventListener('click', event => {
        if (!suppressClick) return;
        suppressClick = false; event.preventDefault(); event.stopImmediatePropagation();
    }, { signal, capture: true });
    viewport.addEventListener('scroll', refresh, { signal, passive: true });
    const observer = new ResizeObserver(() => { cancel(); refresh(); }); observer.observe(viewport); observer.observe(content);
    return { element, controls, refresh, dispose() { cancel(); controller.abort(); observer.disconnect(); controls.remove(); } };
}
