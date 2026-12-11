import { setupLanguageSelector, getActiveLanguage, setLanguage, onLanguageChange } from '../../../GameWorksOAK/src/lib/core/i18n.js';
import { gameText } from '../game/gameMessages.js';
import { bindText, bindAttribute } from './localization.js';
import './settings.css';

export function createSettings(host) {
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
    bindText(heading, () => gameText('settings'));
    const language = document.createElement('fieldset'); language.className = 'SettingsLanguages';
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
    const closeButton = document.createElement('button'); closeButton.type = 'button'; closeButton.tabIndex = -1;
    closeButton.className = 'Button SettingsClose texture-raised'; bindText(closeButton, () => gameText('close'));
    closeButton.addEventListener('click', () => dialog.close(), { signal });
    dialog.append(heading, language, closeButton); host.append(button, dialog);
    button.addEventListener('click', () => {
        if (dialog.open) return;
        button.setAttribute('aria-expanded', 'true'); dialog.showModal();
    }, { signal });
    dialog.addEventListener('close', () => button.setAttribute('aria-expanded', 'false'), { signal });
    dialog.addEventListener('keydown', event => { if (event.key === 'Tab') event.preventDefault(); }, { signal });
    function attachTo(fixedLayer) {
        button.classList.toggle('state-in-area', Boolean(fixedLayer));
        (fixedLayer ?? host).append(button);
    }
    return { button, dialog, attachTo, dispose() {
        dialog.close(); unsubscribe(); selector._i18nUnsubscribe(); controller.abort(); button.remove(); dialog.remove();
    } };
}
