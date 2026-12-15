import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { rankedResults, rankingMetrics } from './personalRecords.js';
import { framedArtwork } from './galleryArtwork.js';
import { createGalleryViewer } from './galleryViewer.js';
import { releasePaintings } from './paintingImages.js';
import { cardName } from '../cardNames.js';
import { createScrollBar } from '../ui/scrollBar.js';
import './recordsScreen.css';

const metrics = { fame: 'journalFame', day: 'journalDays', shipped: 'journalShipped', maxCredit: 'maxCredit' };
const make = (tag, className) => { const node = document.createElement(tag); node.className = className; return node; };
function text(tag, className, key) { return bindText(make(tag, className), () => gameText(key)); }
function button(key, action) {
    const node = text('button', 'Button texture-raised', key); node.type = 'button'; node.tabIndex = -1;
    node.addEventListener('click', action); return node;
}
export function recordDate(timestamp) {
    const date = new Date(timestamp), pad = value => String(value).padStart(2, '0');
    return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createRecordsScreen(root, records, definitions, onExit) {
    const screen = make('section', 'RecordsScreen texture-records');
    screen.style.setProperty('--cork-board-image', `url("${import.meta.env.BASE_URL}assets/backgrounds/cork-board-background.webp")`);
    screen.append(text('h1', 'RecordsTitle', 'records'));
    const kinds = make('nav', 'RecordsKinds');
    const ranking = button('ranking', () => {}); ranking.classList.add('state-selected'); ranking.setAttribute('aria-pressed', 'true');
    const achievements = button('achievementsSoon', () => {}); achievements.disabled = true;
    kinds.append(ranking, achievements); screen.append(kinds);
    const tabs = make('nav', 'RecordsMetrics'); screen.append(tabs);
    const list = make('div', 'RecordsList texture-tinted');
    const headings = make('div', 'RecordsRow RecordsHeadings texture-label-inverse');
    for (const key of ['rank', 'recordDate', ...rankingMetrics.map(metric => metrics[metric]), 'representativePaintings']) {
        headings.append(text('span', '', key));
    }
    const scroller = make('div', 'RecordsViewport'), content = make('div', 'RecordsContent'); scroller.append(content);
    const bar = createScrollBar(scroller, content, { trackTexture: 'texture-recessed', thumbTexture: 'texture-painted' });
    list.append(headings, scroller, bar.element); screen.append(list);
    const footer = make('footer', 'RecordsFooter'); footer.append(button('galleryReturn', onExit)); screen.append(footer);
    const metricButtons = new Map();
    const viewer = createGalleryViewer(screen, records, definitions);
    function row(entry, rank, metric) {
        const node = make('article', 'RecordsRow'); node.dataset.order = entry.order;
        const place = make('strong', 'RecordRank'); place.textContent = String(rank);
        const date = make('div', 'RecordDate'); date.append(document.createTextNode(recordDate(entry.endedAt)));
        node.append(place, date);
        for (const key of rankingMetrics) {
            const value = make('div', 'RecordValue'); value.dataset.metric = key;
            value.classList.toggle('state-selected', key === metric);
            value.append(text('small', 'RecordMetricLabel', metrics[key]));
            const number = make('strong', 'RecordNumber'); number.textContent = String(entry[key]); value.append(number); node.append(value);
        }
        const paintings = make('div', 'RecordPaintings');
        for (const painting of entry.paintings) {
            const canvas = make('button', 'RecordPainting GalleryCard');
            canvas.type = 'button'; canvas.tabIndex = -1; canvas.dataset.grade = painting.id[0];
            canvas.dataset.selectedStep = String(painting.step);
            bindAttribute(canvas, 'aria-label', () => `${cardName(painting.id)} · Step${painting.step}`);
            canvas.append(framedArtwork(painting.id, painting.step));
            canvas.addEventListener('click', () => viewer.open(painting.id, painting.step, canvas));
            paintings.append(canvas);
        }
        node.append(paintings); return node;
    }
    function select(metric) {
        for (const [key, tab] of metricButtons) {
            tab.classList.toggle('state-selected', key === metric); tab.setAttribute('aria-pressed', String(key === metric));
        }
        releasePaintings(content); content.replaceChildren();
        const entries = rankedResults(records, metric);
        if (!entries.length) content.append(text('p', 'RecordsEmpty', 'noRecords'));
        entries.forEach((entry, index) => content.append(row(entry, index + 1, metric)));
        scroller.scrollTop = 0; bar.refresh();
    }
    for (const metric of rankingMetrics) {
        const tab = button(metrics[metric], () => select(metric)); metricButtons.set(metric, tab); tabs.append(tab);
    }
    root.append(screen); select('fame');
    return { element: screen, dispose() { viewer.dispose(); bar.dispose(); releasePaintings(screen); screen.remove(); } };
}
