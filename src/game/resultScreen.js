import { createResultJournal } from './resultJournal.js';
import { animateProgress } from './playAnimation.js';
import './resultScreen.css';

export const resultTiming = Object.freeze({ darken: 300, gameOver: 1000, expand: 600, images: 4000 });

function prepareImages(host, signal) {
    return Promise.all([...host.querySelectorAll('img')].map(image => new Promise(resolve => {
        let timer;
        function finish() {
            clearTimeout(timer); image.removeEventListener('load', finish); image.removeEventListener('error', finish);
            signal.removeEventListener('abort', finish);
            const success = image.complete && image.naturalWidth > 0;
            image.classList.toggle('state-unavailable', !success); resolve(success);
        }
        if (image.complete || signal.aborted) { finish(); return; }
        timer = setTimeout(finish, resultTiming.images);
        image.addEventListener('load', finish); image.addEventListener('error', finish);
        signal.addEventListener('abort', finish, { once: true });
    })));
}

export function createResultScreen(root, { onExit, onReady }) {
    const controller = new AbortController(), { signal } = controller;
    let overlay, backdrop, message, journal, background, introduction, originalSource, previousVisibility, shown = false;
    function begin() {
        if (overlay || signal.aborted) return;
        background = [...root.children].map(node => [node, node.inert]);
        for (const [node] of background) node.inert = true;
        overlay = document.createElement('div'); overlay.className = 'ResultScreen state-preparing';
        backdrop = document.createElement('div'); backdrop.className = 'ResultBackdrop';
        message = document.createElement('div'); message.className = 'ResultGameOver'; message.textContent = 'GAME OVER';
        message.setAttribute('role', 'status'); overlay.append(backdrop, message); root.append(overlay);
        for (const type of ['keydown', 'keypress', 'keyup']) document.addEventListener(type, event => {
            if (event.target.closest?.('dialog[open]') || root.querySelector('.GameCardDetail')) return;
            event.preventDefault(); event.stopImmediatePropagation();
        }, { capture: true, signal });
        introduction = (async () => {
            if (!await animateProgress(resultTiming.darken, progress => { backdrop.style.opacity = String(progress); }, signal)) return;
            message.classList.add('state-visible');
            await animateProgress(resultTiming.gameOver, () => {}, signal);
        })();
    }
    async function show(result) {
        if (shown || signal.aborted) return;
        shown = true; begin();
        journal = createResultJournal(root, result, onExit);
        overlay.append(journal.panel); journal.panel.inert = true;
        journal.refresh();
        await Promise.all([introduction, prepareImages(journal.panel, signal)]);
        if (signal.aborted) return;
        originalSource = root.querySelector('.InfoDay');
        if (originalSource) { previousVisibility = originalSource.style.visibility; originalSource.style.visibility = 'hidden'; }
        overlay.classList.add('state-expanding');
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const viewport = journal.viewport;
        const draw = progress => {
            const from = originalSource.getBoundingClientRect(), target = viewport.parentElement.getBoundingClientRect();
            const to = { x: target.x, y: target.y, width: parseFloat(getComputedStyle(viewport).width) };
            const amount = 1 - progress * progress * (3 - 2 * progress);
            const scale = 1 + (from.width / to.width - 1) * amount;
            viewport.style.transform = `translate(${(from.x - to.x) * amount}px, ${(from.y - to.y) * amount}px) scale(${scale})`;
        };
        const expanding = !reduced && originalSource;
        if (expanding) draw(0);
        message.classList.remove('state-visible'); overlay.classList.remove('state-preparing');
        if (expanding) await animateProgress(resultTiming.expand, draw, signal);
        if (signal.aborted) return;
        viewport.style.removeProperty('transform'); overlay.classList.remove('state-expanding');
        journal.panel.inert = false; journal.refresh(); onReady?.(journal.panel);
    }
    return { begin, show, get layout() { return journal?.cover.layout; }, dispose() {
        controller.abort(); journal?.dispose(); overlay?.remove();
        if (originalSource) originalSource.style.visibility = previousVisibility;
        for (const [node, inert] of background ?? []) node.inert = inert;
    } };
}
