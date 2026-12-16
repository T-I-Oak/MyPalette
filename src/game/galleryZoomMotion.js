const ZOOM_DURATION_MS = 320;

export function zoomTransform(source, target) {
    return `translate(${source.x - target.x}px, ${source.y - target.y}px) scale(${source.width / target.width}, ${source.height / target.height})`;
}

export function animateGalleryZoom(frame, source, { closing = false, reduced, onFinish }) {
    if (reduced) { onFinish(); return { finish() {}, cancel() {} }; }
    const transform = zoomTransform(source.getBoundingClientRect(), frame.getBoundingClientRect());
    const keys = [{ transform, transformOrigin: 'top left' }, { transform: 'none', transformOrigin: 'top left' }];
    const animation = frame.animate(closing ? keys.reverse() : keys, {
        duration: ZOOM_DURATION_MS, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'both',
    });
    let settled = false;
    function cancel() { settled = true; animation.onfinish = null; animation.cancel(); }
    animation.onfinish = () => {
        if (settled) return;
        cancel(); onFinish();
    };
    return { finish() { if (!settled) animation.finish(); }, cancel };
}
