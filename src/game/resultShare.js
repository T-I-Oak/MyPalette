import { getActiveLanguage, onLanguageChange } from '../../../GameWorksOAK/src/lib/core/i18n.js';
import { createShareController } from './resultShareController.js';
import { createResultShareImage } from './resultShareImage.js';
import { shareResultImage } from './resultShareService.js';
import { showResultShareConfirm } from './resultShareConfirm.js';
import { gameText } from './gameMessages.js';

export function createResultShare(result, cover, button, status) {
    let confirmation, started = false, language, text;
    const controller = createShareController({
        generate: signal => createResultShareImage(result, cover.layout, signal), share: shareResultImage,
        copied: message => { confirmation = showResultShareConfirm(message); },
        update(state) {
            button.disabled = ['idle', 'preparing', 'sharing', 'disposed'].includes(state);
            button.textContent = gameText(state === 'failed' ? 'shareRetry' : 'journalShare');
            status.textContent = state === 'preparing' ? gameText('sharePreparing') : state === 'sharing' ? gameText('shareSending') : state === 'failed' ? gameText('shareFailed') : '';
        },
    });
    function prepare() {
        confirmation?.dispose(); confirmation = null; language = getActiveLanguage();
        text = `【My Palette】\n${gameText('shareResult', { day: result.day, count: result.shipped.length, fame: result.fame })}\nhttps://t-i-oak.github.io/MyPalette/\n#MyPalette #GameWorksOAK`;
        void controller.prepare();
    }
    const click = () => { if (controller.state === 'failed') void controller.retry(text); else void controller.send(text); };
    button.addEventListener('click', click);
    const unsubscribe = onLanguageChange(() => { if (started && language !== getActiveLanguage()) prepare(); });
    return { refresh() {
        if (!started && (!result.shipped.length || cover.layout)) { started = true; prepare(); }
    }, dispose() { unsubscribe(); controller.dispose(); confirmation?.dispose(); button.removeEventListener('click', click); } };
}
