import { createElement } from '../ui/dom.js';
import { bindText } from '../ui/localization.js';
import { gameText } from './gameMessages.js';

export function translatedButton(key, action) {
    const button = createElement('button', 'Button texture-raised texture-bordered');
    button.type = 'button';
    button.tabIndex = -1;
    bindText(button, () => gameText(key));
    button.addEventListener('click', action);
    return button;
}
