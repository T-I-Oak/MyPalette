import { gameText } from './gameMessages.js';

export function showResultShareConfirm(text) {
    const previous = document.activeElement, dialog = document.createElement('dialog'); dialog.className = 'ResultShareConfirm texture-share-paper texture-scrim-backdrop';
    const title = document.createElement('h2'); title.id = 'result-share-title'; title.textContent = gameText('shareConfirmTitle'); dialog.setAttribute('aria-labelledby', title.id);
    const description = document.createElement('p'); description.id = 'result-share-message'; description.textContent = gameText('sharePaste'); dialog.setAttribute('aria-describedby', description.id);
    const open = document.createElement('button'), close = document.createElement('button');
    for (const button of [open, close]) { button.type = 'button'; button.className = 'Button texture-raised'; }
    open.textContent = gameText('shareOpenX'); close.textContent = gameText('close');
    function dispose() { dialog.close(); dialog.remove(); if (previous?.isConnected) previous.focus(); }
    open.addEventListener('click', () => { window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer'); dispose(); });
    close.addEventListener('click', dispose); dialog.addEventListener('cancel', event => { event.preventDefault(); dispose(); });
    dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        if ((!event.shiftKey && document.activeElement === close) || (event.shiftKey && document.activeElement === open)) {
            event.preventDefault(); (event.shiftKey ? close : open).focus();
        }
    });
    dialog.append(title, description, open, close); document.body.append(dialog); dialog.showModal(); close.focus();
    return { dispose };
}
