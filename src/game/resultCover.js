import { bindPainting, releasePaintings } from './paintingImages.js';
import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { drawFameIcon } from '../icons/laurel.js';
import { createPaintingLayout } from './resultLayout.js';

export function createResultCover(result, initialLayout) {
    const element = document.createElement('section'); element.className = 'JournalCover';
    const title = document.createElement('h1'); title.className = 'JournalCoverTitle';
    const titleText = document.createElement('span'); titleText.className = 'JournalCoverTitleText texture-pencil-heading';
    bindText(titleText, () => gameText('journalCoverTitle')); title.append(titleText);
    const stats = document.createElement('div'); stats.className = 'JournalStats';
    for (const [key, value] of [['journalDays', 'journalDayCount'], ['journalFame', null], ['journalShipped', 'journalPaintingCount']]) {
        const stat = document.createElement('div'), label = document.createElement('div'), number = document.createElement('strong');
        label.className = 'JournalStatLabel'; bindText(label, () => gameText(key));
        if (value) {
            const digits = document.createElement('span'), unit = document.createElement('small');
            digits.textContent = String(key === 'journalDays' ? result.day : result.shipped.length);
            bindText(unit, () => gameText(key === 'journalDays' ? 'journalDayUnit' : 'journalPaintingUnit'));
            number.append(digits, unit);
        }
        else {
            const fame = document.createElement('canvas'); fame.width = fame.height = 220;
            fame.className = 'JournalFame';
            const context = fame.getContext('2d'); context.scale(2.2, 2.2);
            drawFameIcon(context, result.fame, { total: true });
            bindAttribute(fame, 'aria-label', () => gameText('fame', { count: result.fame })); number.append(fame);
        }
        stat.append(label, number); stats.append(stat);
    }
    const body = document.createElement('div'); body.className = 'JournalCoverBody';
    body.append(stats); element.append(title, body);
    let layout = initialLayout, resize;
    if (result.shipped.length) {
        const gallery = document.createElement('div'); gallery.className = 'JournalPaintings'; body.append(gallery);
        const items = result.shipped.map(card => {
            const image = document.createElement('img'); image.className = 'JournalPainting texture-paper-shadow';
            bindPainting(image, card.id, 3);
            bindAttribute(image, 'alt', () => cardName(card.id)); image.draggable = false;
            gallery.append(image); return image;
        });
        const draw = () => {
            if (!gallery.clientWidth || !gallery.clientHeight) return;
            layout ??= createPaintingLayout(result.shipped, gallery.clientWidth / gallery.clientHeight);
            const { bounds, paintingSize } = layout;
            const scale = Math.min(gallery.clientWidth / bounds.width, gallery.clientHeight / bounds.height) * .96;
            layout.paintings.forEach((card, index) => {
                const image = items[index];
                image.style.width = `${paintingSize.width * scale}px`; image.style.height = `${paintingSize.height * scale}px`;
                image.style.left = `${gallery.clientWidth / 2 + (card.x - bounds.x - bounds.width / 2) * scale}px`;
                image.style.top = `${gallery.clientHeight / 2 + (card.y - bounds.y - bounds.height / 2) * scale}px`;
                image.style.transform = `translate(-50%, -50%) rotate(${card.angle}deg)`;
            });
        };
        resize = new ResizeObserver(draw); resize.observe(gallery);
        return { element, draw, get layout() { return layout; }, dispose() { releasePaintings(element); resize.disconnect(); } };
    }
    element.classList.add('state-empty');
    return { element, draw() {}, get layout() { return null; }, dispose() {} };
}
