export function preventBrowserContextMenu(surface) {
    const textInputTypes = new Set(['text', 'search', 'tel', 'url', 'email', 'password', 'number']);
    const cancel = event => {
        const target = event.composedPath()[0];
        const text = target.closest?.('input, textarea, .GameBrowserText');
        if (target.isContentEditable || (text && (text.tagName !== 'INPUT' || textInputTypes.has(text.type)))) return;
        event.preventDefault();
    };
    const options = { capture: true };
    for (const type of ['contextmenu', 'dragstart']) surface.addEventListener(type, cancel, options);
    return () => {
        for (const type of ['contextmenu', 'dragstart']) surface.removeEventListener(type, cancel, options);
    };
}

export function preventBrowserZoom(surface) {
    const cancel = event => event.preventDefault();
    const cancelPinch = event => {
        if (event.touches.length > 1) event.preventDefault();
    };
    const handlers = [
        ['touchstart', cancelPinch],
        ['touchmove', cancelPinch],
        ['gesturestart', cancel],
        ['gesturechange', cancel],
        ['dblclick', cancel],
    ];
    const options = { passive: false, capture: true };
    for (const [type, handler] of handlers) surface.addEventListener(type, handler, options);
    return () => {
        for (const [type, handler] of handlers) surface.removeEventListener(type, handler, options);
    };
}

// Game controls use click/tap; editable fields retain native focus and IME behavior.
export function preventGameControlFocus(surface) {
    const control = event => {
        const target = event.target;
        if (target.isContentEditable || target.closest?.('input, select, textarea, [contenteditable]')) return null;
        return target.closest?.('button, a[href], [role="button"], [role="tab"], [role="scrollbar"], [tabindex]');
    };
    const prevent = event => { if (control(event)) event.preventDefault(); };
    const blur = event => { control(event)?.blur(); };
    surface.addEventListener('mousedown', prevent, { capture: true });
    surface.addEventListener('focusin', blur, { capture: true });
    return () => {
        surface.removeEventListener('mousedown', prevent, { capture: true });
        surface.removeEventListener('focusin', blur, { capture: true });
    };
}
