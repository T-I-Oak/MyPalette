import { bindText, bindAttribute } from '../localization.js';
import { gameText } from '../../game/gameMessages.js';
import { ScreenLayout, areaDefinitions } from './ScreenLayout.js';
import { CanvasArea } from './CanvasArea.js';
import { createDomTransitionSurface } from '../areaTransition/index.js';

export function createLayoutScreen(viewport, button) {
    const root = document.createElement('div');
    root.className = 'LayoutContent';
    root.style.setProperty('--atelier-image', `url("${import.meta.env.BASE_URL}assets/backgrounds/atelier-background.webp")`);
    root.style.setProperty('--cork-board-image', `url("${import.meta.env.BASE_URL}assets/backgrounds/cork-board-background.webp")`);
    viewport.append(root);
    root.append(button);
    const floor = document.createElement('div');
    floor.className = 'LayoutAtelierFloor';
    floor.setAttribute('aria-hidden', 'true');
    root.prepend(floor);
    const board = document.createElement('div');
    board.className = 'LayoutCorkBoard';
    board.setAttribute('aria-hidden', 'true');
    root.append(board);
    // Layout coordinates are CSS pixels; the transition surface applies no extra screen scale.
    function createLayer(className) {
        const layer = document.createElement('div');
        layer.className = `LayoutComponentLayer ${className}`;
        root.append(layer);
        return layer;
    }
    const mainLayer = createLayer('LayoutMainLayer');
    const mainFixedLayer = createLayer('LayoutMainFixedLayer');
    const panelLayer = createLayer('LayoutPanelLayer');
    const panelFixedLayer = createLayer('LayoutPanelFixedLayer');
    const movingLayer = createLayer('LayoutMovingLayer');
    const panelAreas = new Set(['stock', 'discard', 'deck']);
    const surface = createDomTransitionSurface(root, { x: 0, y: 0, scale: 1 }, {
        areaRootFor: area => panelAreas.has(area.id) ? panelLayer : mainLayer,
        transitionRoot: movingLayer,
        relativeToRoot: true,
        viewportTransformFor: () => {
            const { x, y } = root.getBoundingClientRect();
            return { x, y, scale: 1 };
        },
    });
    const areas = new Map(Object.entries(areaDefinitions).map(([id, definition]) => {
        const canvas = document.createElement('canvas');
        canvas.className = 'LayoutArea';
        canvas.dataset.area = id;
        canvas.setAttribute('role', 'img');
        const name = () => gameText(({ info: 'infoArea', play: 'playArea', palette: 'paletteArea', stock: 'stockArea', discard: 'discard', deck: 'deck', hand: 'hand' })[id]);
        bindAttribute(canvas, 'aria-label', name);
        root.append(canvas);
        const fixedLayer = document.createElement('div');
        fixedLayer.className = 'LayoutAreaFixed';
        fixedLayer.dataset.area = id;
        (panelAreas.has(id) ? panelFixedLayer : mainFixedLayer).append(fixedLayer);
        const area = new CanvasArea(id, surface, definition, canvas, fixedLayer);
        bindText(fixedLayer.querySelector('.LayoutAreaName'), name);
        if (panelAreas.has(id)) {
            fixedLayer.firstElementChild.classList.replace('texture-text-outline', 'texture-sticky-note');
        }
        return [id, area];
    }));
    const layout = new ScreenLayout();
    const listeners = new Set();
    let progress = 0;
    let target = 0;
    let animation = 0;
    let lastTime;
    let mode;
    let manualRevision = 0;
    const durationMs = 260;

    function render() {
        const width = viewport.clientWidth;
        const height = viewport.getBoundingClientRect().height;
        if (!width || !height) return;
        layout.definitions = Object.fromEntries([...areas].map(([id, area]) => [id, area.getLayoutRequirements()]));
        const frame = layout.calculate(width, height, progress);
        mode = frame.mode;
        root.style.height = `${frame.height}px`;
        viewport.dataset.layout = frame.mode;
        root.dataset.layout = frame.mode;
        const play = frame.areas.play.drawRect;
        root.style.setProperty('--atelier-floor-y', `${play.y + play.height * 0.57}px`);
        root.style.setProperty('--atelier-image-width', `${Math.max(width, frame.height * 1672 / 941)}px`);
        const { rect: stock, visible: boardVisible } = frame.areas.stock;
        const deck = frame.areas.deck.rect;
        Object.assign(board.style, {
            left: `${stock.x}px`, top: `${stock.y}px`,
            width: `${stock.width}px`, height: `${deck.y + deck.height - stock.y}px`,
        });
        board.hidden = !boardVisible;
        for (const [id, area] of areas) area.applyLayout(frame.areas[id], window.devicePixelRatio);
        for (const listener of listeners) listener(frame);
        button.hidden = frame.mode === 'A';
        button.style.right = `${width - stock.x}px`;
        button.style.top = `${stock.y}px`;
        button.setAttribute('aria-expanded', String(target === 1));
        bindAttribute(button, 'aria-label', () => gameText(target === 1 ? 'closePanel' : 'openPanel'));
    }

    function tick(time) {
        const delta = lastTime === undefined ? 0 : (time - lastTime) / durationMs;
        lastTime = time;
        progress = target > progress ? Math.min(target, progress + delta) : Math.max(target, progress - delta);
        render();
        animation = progress === target ? 0 : requestAnimationFrame(tick);
    }

    function setPanel(open) {
        target = open ? 1 : 0;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            cancelAnimationFrame(animation);
            animation = 0;
            progress = target;
            render();
        } else if (!animation) {
            lastTime = undefined;
            animation = requestAnimationFrame(tick);
        }
    }
    button.addEventListener('click', () => {
        manualRevision++;
        setPanel(target !== 1);
    });
    new ResizeObserver(render).observe(viewport);
    viewport.addEventListener('scroll', render, { passive: true });
    // Resolution can change without any change to the CSS display size.
    let pixelRatio = window.devicePixelRatio;
    function watchResolution() {
        if (pixelRatio !== window.devicePixelRatio) {
            pixelRatio = window.devicePixelRatio;
            render();
        }
        requestAnimationFrame(watchResolution);
    }
    requestAnimationFrame(watchResolution);
    render();
    return { areas, surface, render,
        get panelState() { return { mode, open: target === 1, progress, manualRevision }; },
        openPanel() { if (target !== 1) setPanel(true); },
        closePanel() { if (target !== 0) setPanel(false); },
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); } };
}
