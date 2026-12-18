const recoveryNotice = 'gameworks-save-recovery';
const modals = [];
let layer, background, observer, keyboard;

export function hasGameModal() {
    return modals.length > 0;
}

function blockBackground() {
    for (const node of document.body.children) {
        if (node === layer || node.matches(`${recoveryNotice}, script, style`) || background.has(node)) continue;
        background.set(node, node.inert);
        node.inert = true;
    }
}

function handleKey(event) {
    const modal = modals.at(-1);
    const allowed = event.target.closest?.(recoveryNotice) || (modal.allowPanelKeys && modal.panel.contains(event.target));
    const escape = event.key === 'Escape';
    const tab = event.key === 'Tab';
    if (allowed && !escape && !tab) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type !== 'keydown') return;
    if (escape && !event.repeat) modal.onEscape?.();
}

export function openGameModal(panel, { initialFocus, returnFocus, onEscape, allowPanelKeys = true }) {
    const previous = modals.at(-1);
    if (!previous) {
        layer = document.createElement('div');
        layer.className = 'GameModalLayer texture-scrim';
        document.body.append(layer);
        background = new Map();
        blockBackground();
        observer = new MutationObserver(blockBackground);
        observer.observe(document.body, { childList: true });
        keyboard = new AbortController();
        for (const type of ['keydown', 'keypress', 'keyup']) {
            document.addEventListener(type, handleKey, { capture: true, signal: keyboard.signal });
        }
    } else {
        previous.lastFocus = document.activeElement;
        previous.panel.hidden = true;
    }

    const modal = { panel, initialFocus, onEscape, allowPanelKeys };
    modals.push(modal);
    panel.setAttribute('role', 'dialog');
    layer.append(panel);
    initialFocus?.focus();

    return () => {
        const index = modals.indexOf(modal);
        if (index < 0) return;
        const wasTop = modals.at(-1) === modal;
        modals.splice(index, 1);
        panel.remove();
        panel.hidden = false;
        if (!wasTop) return;
        const next = modals.at(-1);
        if (next) {
            next.panel.hidden = false;
            (next.panel.contains(next.lastFocus) ? next.lastFocus : next.initialFocus)?.focus();
            return;
        }
        keyboard.abort();
        observer.disconnect();
        layer.remove();
        for (const [node, inert] of background) node.inert = inert;
        background.clear();
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    };
}
