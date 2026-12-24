import { bindAttribute } from './localization.js';
import { gameText } from '../game/gameMessages.js';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export function scrollBarMetrics(viewport,content,track,scrollOffset) {
    const maxScroll=Math.max(0,content-viewport);
    const thumbSize=maxScroll?Math.min(track,Math.max(32,track*viewport/content)):track;
    const travel=track-thumbSize;
    return {maxScroll,thumbSize,travel,thumbOffset:maxScroll?clamp(scrollOffset,0,maxScroll)/maxScroll*travel:0};
}
export function scrollForThumb(top,metrics) {
    return metrics.travel?clamp(top,0,metrics.travel)/metrics.travel*metrics.maxScroll:0;
}
const axes = {
    horizontal: { size: 'clientWidth', extent: 'scrollWidth', offset: 'scrollLeft',
        rectSize: 'width', start: 'left', pointer: 'clientX', wheel: 'deltaX' },
    vertical: { size: 'clientHeight', extent: 'scrollHeight', offset: 'scrollTop',
        rectSize: 'height', start: 'top', pointer: 'clientY', wheel: 'deltaY' },
};

export function createScrollBar(viewport, content, {
    trackTexture, thumbTexture, orientation = 'vertical', label = 'scrollList', compact = false,
}) {
    const axis = axes[orientation];
    const element = document.createElement('div');
    element.className = `ScrollBar ${trackTexture}`;
    element.classList.toggle('ScrollBarCompact', compact);
    element.setAttribute('role', 'scrollbar');
    bindAttribute(element, 'aria-label', () => gameText(label));
    element.setAttribute('aria-orientation', orientation);
    element.tabIndex = -1;
    const thumb = document.createElement('div');
    thumb.className = `ScrollThumb texture-grip ${thumbTexture}`;
    element.append(thumb);

    const controller = new AbortController();
    const { signal } = controller;
    let active = null;
    const metrics = () => scrollBarMetrics(viewport[axis.size], viewport[axis.extent],
        element[axis.size], viewport[axis.offset]);

    function refresh() {
        const value = metrics();
        element.classList.toggle('state-inactive', !value.maxScroll || !viewport[axis.size]);
        thumb.style[axis.rectSize] = `${value.thumbSize}px`;
        thumb.style[axis.start] = `${value.thumbOffset}px`;
        element.setAttribute('aria-valuemin', '0');
        element.setAttribute('aria-valuemax', String(value.maxScroll));
        element.setAttribute('aria-valuenow', String(Math.round(viewport[axis.offset])));
    }

    function cancel() {
        const previous = active;
        active = null;
        thumb.classList.remove('state-dragging');
        if (previous && element.hasPointerCapture(previous.id)) element.releasePointerCapture(previous.id);
    }

    element.addEventListener('pointerdown', event => {
        const value = metrics();
        if (active || event.button !== 0 || event.isPrimary === false || !value.travel) return;
        const rect = element.getBoundingClientRect();
        const scale = rect[axis.rectSize] / element[axis.size];
        if (!scale) return;
        const pointer = event[axis.pointer];
        if (event.target !== thumb) {
            viewport[axis.offset] = scrollForThumb((pointer - rect[axis.start]) / scale - value.thumbSize / 2, value);
            refresh();
        }
        active = { id: event.pointerId, pointer, position: metrics().thumbOffset, scale };
        element.setPointerCapture(event.pointerId);
        thumb.classList.add('state-dragging');
        event.preventDefault();
    }, { signal, passive: false });
    element.addEventListener('pointermove', event => {
        if (active?.id !== event.pointerId) return;
        const delta = (event[axis.pointer] - active.pointer) / active.scale;
        viewport[axis.offset] = scrollForThumb(active.position + delta, metrics());
        refresh();
        event.preventDefault();
    }, { signal, passive: false });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        element.addEventListener(type, event => {
            if (active?.id === event.pointerId && (type !== 'lostpointercapture' || event.target === element)) cancel();
        }, { signal });
    }
    viewport.addEventListener('scroll', refresh, { signal, passive: true });
    element.addEventListener('wheel', event => {
        if (!event[axis.wheel]) return;
        const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? viewport[axis.size] : 1;
        viewport[axis.offset] += event[axis.wheel] * unit;
        refresh();
        event.preventDefault();
    }, { signal, passive: false });

    const observer = new ResizeObserver(() => { cancel(); refresh(); });
    observer.observe(viewport);
    observer.observe(content);
    observer.observe(element);
    return { element, refresh, cancel, dispose() {
        cancel();
        controller.abort();
        observer.disconnect();
        element.remove();
    } };
}
