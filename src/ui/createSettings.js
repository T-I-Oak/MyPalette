import { setupLanguageSelector, getActiveLanguage, setLanguage, onLanguageChange } from '../../../GameWorksOAK/src/lib/core/i18n.js';
import { gameText } from '../game/gameMessages.js';
import { bindText, bindAttribute } from './localization.js';
import './settings.css';
import { loadCardAlignment, saveCardAlignment } from '../game/cardAlignmentPreferences.js';
import { resetGalleryRecords } from '../game/galleryRecords.js';

export function createSettings(host, { resetRecords = resetGalleryRecords, onRecordsReset = () => {}, isGameInProgress = () => false } = {}) {
    const controller = new AbortController(), { signal } = controller;
    const button = document.createElement('button');
    button.type = 'button'; button.tabIndex = -1;
    button.className = 'Button SettingsButton texture-raised';
    button.setAttribute('aria-haspopup', 'dialog'); button.setAttribute('aria-expanded', 'false');
    bindAttribute(button, 'aria-label', () => gameText('settings'));
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m9 2-.7 3-2 .9-2.7-.9-2 3.5L3.8 11v2l-2.2 2.5 2 3.5 2.7-.9 2 .9.7 3h4l.7-3 2-.9 2.7.9 2-3.5L19.2 13v-2l2.2-2.5-2-3.5-2.7.9-2-.9-.7-3Z"/><circle cx="11" cy="12" r="3.3"/></svg>';
    const dialog = document.createElement('dialog');
    dialog.className = 'SettingsDialog texture-paper texture-scrim-backdrop';
    dialog.setAttribute('aria-labelledby', 'settings-heading');
    const heading = document.createElement('h2'); heading.id = 'settings-heading';
    const language = document.createElement('fieldset'); language.className = 'SettingsChoices SettingsLanguages';
    const legend = document.createElement('legend'); bindText(legend, () => gameText('language'));
    language.append(legend);
    // The common selector registers supported languages before any game screen is created.
    // Its generated options supply the labels for the two in-game selection buttons.
    const selector = document.createElement('select'); selector.hidden = true;
    setupLanguageSelector(selector, ['ja', 'en']);
    const choices = [...selector.children].map(option => {
        const choice = document.createElement('button'); choice.type = 'button'; choice.tabIndex = -1;
        choice.className = 'Button SettingsLanguage texture-raised';
        choice.dataset.language = option.value; choice.textContent = option.textContent;
        choice.addEventListener('click', () => setLanguage(option.value), { signal });
        language.append(choice); return choice;
    });
    function sync() {
        for (const choice of choices) {
            const selected = choice.dataset.language === getActiveLanguage();
            choice.setAttribute('aria-pressed', String(selected)); choice.classList.toggle('state-selected', selected);
        }
    }
    const unsubscribe = onLanguageChange(sync); sync();
    const controls = document.createElement('div'); controls.className = 'SettingsControls';
    const alignment = document.createElement('fieldset'); alignment.className = 'SettingsChoices SettingsAlignment';
    const alignmentLegend = document.createElement('legend'); bindText(alignmentLegend, () => gameText('cardAlignment'));
    alignment.append(alignmentLegend);
    let aligned = loadCardAlignment(), statusKey = '';
    const alignmentChoices = [false, true].map(value => {
        const choice = document.createElement('button'); choice.type = 'button'; choice.tabIndex = -1;
        choice.className = 'Button SettingsAlignmentChoice texture-raised'; choice.dataset.alignment = String(value);
        bindText(choice, () => gameText(value ? 'settingOn' : 'settingOff'));
        choice.addEventListener('click', () => {
            if (aligned === value) return;
            saveCardAlignment(value);
            aligned = value; syncAlignment(); notify('');
        }, { signal });
        alignment.append(choice); return choice;
    });
    const syncAlignment = () => {
        for (const choice of alignmentChoices) {
            const selected = choice.dataset.alignment === String(aligned);
            choice.setAttribute('aria-pressed', String(selected)); choice.classList.toggle('state-selected', selected);
        }
    };
    syncAlignment();
    const status = document.createElement('p'); status.className = 'SettingsStatus'; status.setAttribute('role', 'status');
    bindText(status, () => statusKey ? gameText(statusKey) : '');
    const notify = key => { statusKey = key; status.textContent = key ? gameText(key) : ''; };
    const records = document.createElement('fieldset'); records.className = 'SettingsRecords';
    const recordsLegend = document.createElement('legend'); bindText(recordsLegend, () => gameText('records'));
    const reset = document.createElement('button'); reset.type = 'button'; reset.tabIndex = -1;
    reset.className = 'Button SettingsReset texture-danger'; bindText(reset, () => gameText('resetRecords'));
    records.append(recordsLegend, reset); controls.append(alignment, records);
    const confirmation = document.createElement('section'); confirmation.className = 'SettingsResetConfirmation'; confirmation.hidden = true;
    const warning = document.createElement('p'); bindText(warning, () => gameText('resetRecordsWarning'));
    const ongoing = document.createElement('p'); bindText(ongoing, () => gameText('resetRecordsOngoing'));
    const actions = document.createElement('div'); actions.className = 'SettingsResetActions';
    let confirming = false;
    bindText(heading, () => gameText(confirming ? 'resetRecordsTitle' : 'settings'));
    function confirmReset(show) {
        confirming = show; confirmation.hidden = !show; controls.hidden = show; language.hidden = show;
        footer.hidden = show; ongoing.hidden = !isGameInProgress();
        heading.textContent = gameText(show ? 'resetRecordsTitle' : 'settings');
    }
    for (const [className, label, accept] of [['SettingsResetCancel', 'settingsCancel', false], ['SettingsResetAccept', 'resetRecords', true]]) {
        const action = document.createElement('button'); action.type = 'button'; action.tabIndex = -1;
        action.className = `Button ${className} ${accept ? 'texture-danger' : 'texture-raised'}`; bindText(action, () => gameText(label));
        action.addEventListener('click', () => {
            if (!accept) { confirmReset(false); notify(''); return; }
            resetRecords();
            confirmReset(false); notify('resetRecordsSucceeded'); onRecordsReset();
        }, { signal }); actions.append(action);
    }
    confirmation.append(warning, ongoing, actions);
    reset.addEventListener('click', () => { notify(''); confirmReset(true); }, { signal });
    dialog.addEventListener('cancel', event => {
        if (!confirmation.hidden) { event.preventDefault(); confirmReset(false); notify(''); }
    }, { signal });
    const closeButton = document.createElement('button'); closeButton.type = 'button'; closeButton.tabIndex = -1;
    closeButton.className = 'Button SettingsClose texture-raised'; bindText(closeButton, () => gameText('close'));
    closeButton.addEventListener('click', () => dialog.close(), { signal });
    const footer = document.createElement('div'); footer.className = 'SettingsFooter'; footer.append(closeButton);
    dialog.append(heading, language, controls, confirmation, status, footer); host.append(button, dialog);
    const recoveryNoticeTag = 'gameworks-save-recovery';
    // A native modal makes the rest of the document inert, regardless of z-index.
    function includeRecoveryNotice() {
        if (dialog.open) dialog.append(...[...host.children].filter(node => node.tagName.toLowerCase() === recoveryNoticeTag));
    }
    const recoveryObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(includeRecoveryNotice);
    function restoreRecoveryNotice() {
        recoveryObserver?.disconnect();
        host.append(...dialog.querySelectorAll(recoveryNoticeTag));
    }
    button.addEventListener('click', () => {
        if (dialog.open) return;
        button.setAttribute('aria-expanded', 'true'); dialog.showModal();
        recoveryObserver?.observe(host, { childList: true });
        includeRecoveryNotice();
    }, { signal });
    dialog.addEventListener('close', () => { restoreRecoveryNotice(); button.setAttribute('aria-expanded', 'false'); confirmReset(false); notify(''); }, { signal });
    dialog.addEventListener('keydown', event => { if (event.key === 'Tab') event.preventDefault(); }, { signal });
    function attachTo(fixedLayer) {
        button.classList.toggle('state-in-area', Boolean(fixedLayer));
        (fixedLayer ?? host).append(button);
    }
    return { button, dialog, attachTo, dispose() {
        dialog.close(); restoreRecoveryNotice(); unsubscribe(); selector._i18nUnsubscribe(); controller.abort(); button.remove(); dialog.remove();
    } };
}
