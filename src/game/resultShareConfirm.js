import { openGameModal } from '../ui/gameModal.js';
import { gameText } from './gameMessages.js';

export function showResultShareConfirm(text) {
    const dialog = document.createElement('section'); dialog.className = 'ResultShareConfirm texture-share-paper texture-heavy-outline';
    const title = document.createElement('h2'); title.id = 'result-share-title'; title.textContent = gameText('shareConfirmTitle'); dialog.setAttribute('aria-labelledby', title.id);
    const description = document.createElement('p'); description.id = 'result-share-message'; description.textContent = gameText('sharePaste'); dialog.setAttribute('aria-describedby', description.id);
    const open = document.createElement('button'), close = document.createElement('button');
    for (const button of [open, close]) {
        button.type = 'button'; button.tabIndex = -1; button.className = 'Button texture-raised texture-bordered';
        button.addEventListener('pointerdown', event => event.preventDefault());
    }
    open.textContent = gameText('shareOpenX'); close.textContent = gameText('close');
    dialog.append(title, description, open, close);
    const dispose = openGameModal(dialog, { allowPanelKeys: false });
    open.addEventListener('click', () => { window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer'); dispose(); });
    close.addEventListener('click', dispose);
    return { dispose };
}
