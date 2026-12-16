import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';

// Confirmation gate shared by actions that may need the player's consent:
// reason() returns a message key when confirmation is required, or null to
// execute immediately. canExecute is checked again after acceptance.
export function createConfirmationControl({ canExecute, reason, confirm, execute }) {
    let pending = null, disposed = false, close;
    return {
        request(...args) {
            if (disposed || pending || !canExecute(...args)) return;
            const message = reason(...args);
            if (!message) { execute(...args); return; }
            const token = pending = {};
            close = confirm(message, accepted => {
                if (disposed || pending !== token) return;
                pending = null; close = null;
                if (accepted && canExecute(...args)) execute(...args);
            });
        },
        dispose() { disposed = true; pending = null; close?.(); close = null; },
    };
}

export function showGameConfirmation(root, messageKey, acceptKey, answer) {
    const overlay = document.createElement('div'); overlay.className = 'RerollOverlay texture-scrim-light';
    const dialog = document.createElement('section');
    dialog.className = 'RerollConfirmation texture-floating';
    dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
    bindAttribute(dialog, 'aria-label', () => gameText(messageKey));
    const message = document.createElement('p'); bindText(message, () => gameText(messageKey));
    const actions = document.createElement('div'); actions.className = 'RerollConfirmationActions';
    const background = [...root.children], inert = background.map(node => node.inert);
    for (const node of background) node.inert = true;
    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        overlay.remove();
        background.forEach((node, index) => { node.inert = inert[index]; });
    };
    for (const [label, accepted] of [['back', false], [acceptKey, true]]) {
        const button = document.createElement('button'); button.type = 'button'; button.tabIndex = -1;
        button.className = 'Button texture-raised'; bindText(button, () => gameText(label));
        button.addEventListener('click', () => { if (!closed) { close(); answer(accepted); } });
        actions.append(button);
    }
    dialog.append(message, actions); overlay.append(dialog); root.append(overlay);
    return close;
}
