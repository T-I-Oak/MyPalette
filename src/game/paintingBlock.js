import { bindAttribute } from '../ui/localization.js';
import { cardMessages } from './cardMessages.js';
import { paintingBlockIcon } from './paintingBlockIcon.js';
import { bindPaintingHeading } from '../cardIcons.js';

export function paintingBlock(kind, content, description, explain = false) {
    const row = document.createElement('div'); row.className = 'PaintingBlock texture-coded ' + kind;
    const label = paintingBlockIcon(kind, description);
    if (['goal', 'play', 'reward'].includes(kind)) bindAttribute(label.firstElementChild, 'aria-label', () => cardMessages()[kind]);
    if (explain) bindPaintingHeading(label, kind);
    row.append(label, content);
    return row;
}
