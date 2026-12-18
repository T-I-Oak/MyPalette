import { drawIconPlan } from '../icons/render.js';

export const cardIconPlans = new WeakMap();
const layers = new Map();
const observedLayers = new WeakMap();
const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
    const changed = new Set(entries.map(({ target }) => observedLayers.get(target)));
    for (const layer of changed) {
        if (!layer) continue;
        layer.layout = null;
        paint(layer);
    }
});

function paint(layer) {
    const { panel, canvas, icons } = layer;
    if (!panel.isConnected) return;
    const viewport = layer.scale == null && panel.currentCSSZoom == null
        ? panel.closest('.GameCardDetailViewport, .GameCardAreaContent') : null;
    const scale = layer.scale ?? panel.currentCSSZoom ?? (viewport && Number(getComputedStyle(viewport).zoom) || 1);
    const ratio = scale * window.devicePixelRatio;
    if (!layer.layout) {
        const width = panel.clientWidth, height = panel.clientHeight;
        if (!width || !height) return;
        const slots = icons.map(frame => {
            // Offsets stay in the card's layout coordinates during rotation and flips.
            const block = frame.offsetParent;
            const clipX = block.offsetLeft + block.clientLeft;
            const clipY = block.offsetTop + block.clientTop;
            return {
                plan: cardIconPlans.get(frame),
                x: clipX + frame.offsetLeft,
                y: clipY + frame.offsetTop,
                width: parseFloat(getComputedStyle(frame).width),
                height: parseFloat(getComputedStyle(frame).height),
                clipX, clipY, clipWidth: block.clientWidth, clipHeight: block.clientHeight,
            };
        });
        layer.layout = { width, height, slots };
        layer.painted = false;
    }
    const { width, height, slots } = layer.layout;
    const pixelsWide = Math.max(1, Math.round(width * ratio));
    const pixelsHigh = Math.max(1, Math.round(height * ratio));
    if (layer.painted && canvas.width === pixelsWide && canvas.height === pixelsHigh) return;
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    const ctx = canvas.getContext('2d');
    ctx.resetTransform();
    ctx.clearRect(0, 0, pixelsWide, pixelsHigh);
    ctx.scale(pixelsWide / width, pixelsHigh / height);
    for (const slot of slots) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(slot.clipX, slot.clipY, slot.clipWidth, slot.clipHeight);
        ctx.clip();
        drawIconPlan(ctx, slot.plan, slot.x, slot.y, slot.width, slot.height);
        ctx.restore();
    }
    layer.painted = true;
}

function redrawCardIconLayers() {
    for (const layer of layers.values()) {
        layer.layout = null;
        paint(layer);
    }
}

window.addEventListener('resize', redrawCardIconLayers);
function watchPixelRatio() {
    const resolution = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    resolution.addEventListener('change', () => {
        watchPixelRatio();
        redrawCardIconLayers();
    }, { once: true });
}
watchPixelRatio();

export function mountCardIconLayer(panel, scale) {
    const icons = [...panel.querySelectorAll('.PaintingIconFrame')];
    if (!icons.length) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'PaintingIconLayer';
    canvas.setAttribute('aria-hidden', 'true');
    panel.append(canvas);
    const targets = [panel, ...panel.querySelectorAll('.PaintingBlock'), ...icons];
    const layer = { panel, canvas, icons, targets, scale };
    layers.set(panel, layer);
    for (const target of targets) {
        observedLayers.set(target, layer);
        observer?.observe(target);
    }
    paint(layer);
}

export function drawCardIconLayer(panel, scale) {
    const layer = layers.get(panel);
    if (!layer) return;
    layer.scale = scale;
    paint(layer);
}

export function releaseCardIconLayers(root) {
    const panels = root.matches('.PaintingPanel') ? [root] : root.querySelectorAll('.PaintingPanel');
    for (const panel of panels) {
        const layer = layers.get(panel);
        if (!layer) continue;
        for (const target of layer.targets) {
            observer?.unobserve(target);
            observedLayers.delete(target);
        }
        layers.delete(panel);
        layer.canvas.remove();
    }
}
