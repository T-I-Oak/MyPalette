import { createScrollBar } from '../ui/scrollBar.js';
import { bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';

const ARROW_SCROLL_RATIO = .8;
const DRAG_THRESHOLD_PX = 6;

export function createGalleryScroll(viewport, content) {
    const bar = createScrollBar(viewport, content, {
        orientation: 'horizontal', label: 'gallery', compact: true,
        trackTexture: 'texture-scroll-track', thumbTexture: 'texture-scroll-thumb',
    });
    const controls = document.createElement('div');
    controls.className = 'GalleryScrollControls';
    const controller = new AbortController();
    const { signal } = controller;
    function arrow(symbol, key, direction) {
        const button = document.createElement('button');
        button.className = 'ScrollArrow texture-scroll-arrow';
        button.type = 'button';
        button.tabIndex = -1;
        button.textContent = symbol;
        bindAttribute(button, 'aria-label', () => gameText(key));
        button.addEventListener('click', () => {
            viewport.scrollLeft += direction * viewport.clientWidth * ARROW_SCROLL_RATIO;
        }, { signal });
        return button;
    }
    controls.append(arrow('◀', 'galleryScrollLeft', -1), bar.element, arrow('▶', 'galleryScrollRight', 1));

    let drag = null;
    let suppressClick = false;
    function cancel() {
        const previous = drag;
        drag = null;
        if (previous && viewport.hasPointerCapture(previous.id)) viewport.releasePointerCapture(previous.id);
    }

    viewport.addEventListener('pointerdown', event => {
        if (drag || event.button !== 0 || event.isPrimary === false) return;
        const scale = viewport.getBoundingClientRect().width / viewport.clientWidth;
        if (!scale) return;
        suppressClick = false;
        drag = { id: event.pointerId, x: event.clientX, start: viewport.scrollLeft, scale, moved: false };
        if (event.pointerType === 'mouse') event.preventDefault();
    }, { signal, passive: false });
    viewport.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        const delta = (event.clientX - drag.x) / drag.scale;
        if (!drag.moved) {
            if (Math.abs(delta) < DRAG_THRESHOLD_PX) return;
            drag.moved = true;
            suppressClick = true;
            viewport.setPointerCapture(event.pointerId);
        }
        viewport.scrollLeft = drag.start - delta;
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        viewport.addEventListener(type, event => {
            if (drag?.id !== event.pointerId) return;
            // Transferring implicit touch capture from the exhibit also bubbles this event.
            if (type === 'lostpointercapture' && event.target !== viewport) return;
            cancel();
        }, { signal });
    }
    viewport.addEventListener('pointerleave', event => {
        if (drag?.id === event.pointerId && !drag.moved) cancel();
    }, { signal });
    viewport.addEventListener('click', event => {
        if (!suppressClick || !event.detail) return;
        suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, { signal, capture: true });
    const observer = new ResizeObserver(cancel);
    observer.observe(viewport);
    observer.observe(content);

    return { controls, refresh: bar.refresh, dispose() {
        cancel();
        controller.abort();
        observer.disconnect();
        bar.dispose();
        controls.remove();
    } };
}
