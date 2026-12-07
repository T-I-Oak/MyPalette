export function createIconPopovers({ createPopup, releasePopup }) {
    let current;
    function close() {
        if (!current) return;
        const { anchor, popup, view } = current;
        current = undefined;
        for (const [type, listener] of listeners) view.removeEventListener(type, listener, true);
        anchor.setAttribute('aria-expanded', 'false');
        releasePopup(popup); popup.remove();
    }
    function position() {
        if (!current) return;
        const { anchor, popup, view } = current;
        if (!anchor.isConnected) { close(); return; }
        const rect = anchor.getBoundingClientRect();
        popup.style.left = `${Math.max(8, Math.min(rect.left, view.innerWidth - popup.offsetWidth - 8))}px`;
        const top = rect.bottom + popup.offsetHeight + 12 < view.innerHeight ? rect.bottom + 6 : rect.top - popup.offsetHeight - 6;
        popup.style.top = `${Math.max(8, Math.min(top, view.innerHeight - popup.offsetHeight - 8))}px`;
    }
    function show(anchor, value, pointerId = null) {
        close();
        const popup = createPopup(value, pointerId !== null);
        const view = anchor.ownerDocument.defaultView;
        (anchor.closest('dialog') || anchor.ownerDocument.body).append(popup);
        current = { anchor, value, popup, pointerId, view };
        for (const [type, listener] of listeners) view.addEventListener(type, listener, true);
        anchor.setAttribute('aria-expanded', 'true');
        position();
    }
    function endPress(event) {
        if (!current || current.pointerId !== event.pointerId) return;
        const { anchor, value } = current;
        const underPointer = anchor.ownerDocument.elementFromPoint(event.clientX, event.clientY);
        if (event.type === 'pointerup' && event.pointerType === 'mouse' && anchor.contains(underPointer)) show(anchor, value);
        else close();
    }
    const blur = event => { if (event.target === current?.view) close(); };
    const listeners = [['pointerup', endPress], ['pointercancel', endPress], ['scroll', close], ['blur', blur],
        ['pagehide', close], ['visibilitychange', close]];
    return {
        refresh: position,
        bind(anchor, value) {
            anchor.setAttribute('role', 'button'); anchor.tabIndex = -1;
            anchor.setAttribute('aria-expanded', 'false');
            anchor.addEventListener('pointerenter', event => {
                if (event.pointerType === 'mouse' && current?.pointerId == null) show(anchor, value);
            });
            anchor.addEventListener('pointerleave', () => { if (current?.anchor === anchor) close(); });
            anchor.addEventListener('pointerdown', event => {
                if (event.button !== 0) return;
                show(anchor, value, event.pointerId);
            });
            // Preserve goal-search listeners on this anchor while blocking card-detail clicks.
            anchor.addEventListener('click', event => event.stopPropagation());
        },
        outside(target) { if (current && !current.anchor.contains(target)) close(); },
        clearHover: close,
        release(root) { if (current && root.contains(current.anchor)) close(); },
    };
}
