import { createCardIcon } from '../cardIcons.js';
import { effectIconCanvas, goalIconCanvas } from '../icons/render.js';
import { describeEffect, describeGoals } from '../cardSummary.js';
import { EFFECTS } from '../effectCatalog.js';
import { createElement } from '../ui/dom.js';
const el = (text, className) => { const node = createElement('span', className); if (text !== undefined) node.textContent = text; return node; };
function editable(edit) {
    return node => {
        node.tabIndex = -1; node.setAttribute('role', 'button'); node.classList.add('state-editable', 'texture-editable');
        node.addEventListener('click', edit);
        node.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); edit(); } });
    };
}
export function goalIcons(goals, edit) {
    const row = el(undefined, 'CardIconSequence');
    if (!goals.length) row.textContent = '目標なし';
    goals.forEach((goal, i) => {
        if (i && goal.join === 'or') row.append(el('|', 'IconConnector texture-subdued'));
        const value = Object.fromEntries(Object.entries({material: goal.material, color: goal.color}).filter(([, value]) => value !== null));
        row.append(createCardIcon(value, describeGoals([goal]), goalIconCanvas, edit && editable(() => edit(i))));
    });
    return row;
}
export function effectIcons(effects, edit) {
    const row = el(undefined, 'CardIconSequence');
    if (!effects.length) row.textContent = '効果なし';
    effects.forEach((effect, i) => row.append(createCardIcon(effect, describeEffect(effect), effectIconCanvas, edit && editable(() => edit(i)))));
    return row;
}
export function effectTypeIcon(type, variant, description) {
    const definition = EFFECTS.find(effect => effect.type === type);
    const example = Object.fromEntries([['type', type], ...definition.fields.map(field =>
        [field.name, ['face', 'lifetime'].includes(field.name) ? variant : field.options ? field.options[0] : 1])]);
    return createCardIcon(example, description, effectIconCanvas);
}
