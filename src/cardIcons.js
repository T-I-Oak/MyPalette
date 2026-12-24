import { bindLocalized, bindText, bindAttribute } from './ui/localization.js';
import { effectIconCanvas, goalIconCanvas, iconAspect } from './icons/render.js';
import { effectIconPlan, goalIconPlan } from './icons/iconPlan.js';
import { faceCanvas } from './dice/icons.js';
import './cardIcons.css';
import { SPECIAL_FACE_EFFECTS } from './effectCatalog.js';
import { cardMessages } from './game/cardMessages.js';
import { paintingBlockIcon } from './game/paintingBlockIcon.js';
import { createIconPopovers } from './iconPopovers.js';
import { cardIconPlans, releaseCardIconLayers } from './game/cardIconLayer.js';

const el = (text, className) => {
    const node = document.createElement('span'); node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};
let tooltip;
let active;
const iconPopovers = createIconPopovers({
    createPopup(value, pressed) {
        const tip = document.createElement('div');
        tip.className = `IconTooltip ${value.kind ? 'PaintingIconDetails' : 'EffectDetails'} texture-paper texture-bordered texture-text`;
        tip.setAttribute('role', 'tooltip');
        const effects = value.kind ? [] : [value];
        if (pressed && !value.kind) {
            for (const part of cardMessages().effectParts(value)) if (typeof part !== 'string') effects.push(part.effect);
        }
        tip.append(value.kind ? descriptionBody(value) : effectBody(effects, false));
        return tip;
    },
    releasePopup: releasePaintingIcons,
});
function effectGraphic(effect, interactive = true, shared = false) {
    const node = createCardIcon(effect, cardMessages().describeEffect(effect), effectIconCanvas, null, effectIconPlan(effect), false, shared);
    bindAttribute(node, 'aria-label', () => cardMessages().describeEffect(effect));
    if (interactive) iconPopovers.bind(node, effect);
    return node;
}
export function effectBody(effects, interactive = true) {
    const body = el(undefined, 'EffectBody');
    for (const effect of effects) {
        const row = el(undefined, 'EffectBodyRow');
        const content = el(undefined, 'EffectBodyText');
        bindLocalized(content, 'effect-description', () => {
            releasePaintingIcons(content); content.replaceChildren();
            for (const part of cardMessages().effectParts(effect)) content.append(typeof part === 'string' ? part : effectGraphic(part.effect, interactive));
        });
        row.append(effectGraphic(effect, false), content); body.append(row);
    }
    return body;
}
function descriptionBody(value) {
    const text = cardMessages();
    const description = value.kind === 'face' ? text.describeGoal(value.face) : text.iconDescriptions[value.kind];
    const graphic = value.kind === 'face'
        ? createCardIcon(value.face, description, goalIconCanvas, null, goalIconPlan(value.face), false)
        : paintingBlockIcon(value.kind, description);
    const body = el(undefined, 'EffectBody');
    const row = el(undefined, 'EffectBodyRow');
    const read = () => { const text = cardMessages(); return value.kind === 'face' ? text.describeGoal(value.face) : text.iconDescriptions[value.kind]; };
    bindAttribute(value.kind === 'face' ? graphic : graphic.firstElementChild, 'aria-label', read);
    row.append(graphic, bindText(el(undefined, 'EffectBodyText'), read)); body.append(row);
    return body;
}
export function bindPaintingHeading(anchor, kind) {
    iconPopovers.bind(anchor, { kind });
}
export function bindDieFaceDescription(anchor, face) {
    iconPopovers.bind(anchor, face.special ? { ...SPECIAL_FACE_EFFECTS[face.special] } : { kind:'face', face });
}
const paintingDrawers = new WeakMap();
const paintingObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
        const viewport = target.closest('.GameCardDetailViewport, .GameCardAreaContent');
        const scale = viewport ? Number(getComputedStyle(viewport).zoom) || 1 : 1;
        paintingDrawers.get(target)?.(target, contentRect.height, scale);
        iconPopovers.refresh();
    }
});
export function createCardIcon(value, description, render, decorate, plan, withTooltip = true, shared = false) {
    const node = el(undefined, 'CardIcon');
    node.setAttribute('role', 'img'); node.setAttribute('aria-label', description);
    decorate?.(node);
    // 描画失敗が設定フォームの生成・修正操作を中断しないよう、描画は別タスクで行う。
    if (plan) {
        const frame = el(undefined, 'PaintingIconFrame');
        const aspect = iconAspect(plan);
        frame.style.width = `calc(var(--painting-icon-size, 28px) * ${aspect})`;
        frame.style.aspectRatio = String(aspect);
        if (shared) cardIconPlans.set(frame, plan);
        else {
            paintingDrawers.set(frame, (target, height, scale) => {
                if (!height) return;
                const pixels = Math.max(16, Math.min(2048, Math.round(height * scale * window.devicePixelRatio)));
                if (pixels === target.firstElementChild?.height) return;
                const canvas = render(value, pixels);
                canvas.setAttribute('aria-hidden', 'true');
                target.replaceChildren(canvas);
            });
            paintingObserver?.observe(frame);
        }
        node.append(frame);
    } else queueMicrotask(() => {
        const canvas = render(value, 96); canvas.setAttribute('aria-hidden', 'true'); node.append(canvas);
    });
    const hide = () => { if (active === node) { tooltip.hidden = true; active = undefined; } };
    const show = () => {
        if (!tooltip) {
            tooltip = document.createElement('div'); tooltip.className = 'IconTooltip texture-paper texture-bordered texture-text';
            tooltip.setAttribute('role', 'tooltip'); document.body.append(tooltip);
        }
        (node.closest('dialog') || document.body).append(tooltip);
        active = node; tooltip.textContent = description; tooltip.hidden = false;
        const rect = node.getBoundingClientRect();
        tooltip.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - tooltip.offsetWidth - 8))}px`;
        tooltip.style.top = `${Math.max(8, rect.bottom + tooltip.offsetHeight + 12 < innerHeight ? rect.bottom + 6 : rect.top - tooltip.offsetHeight - 6)}px`;
    };
    if (!withTooltip) return node;
    node.addEventListener('mouseenter', show);
    node.addEventListener('click', show);
    node.addEventListener('mouseleave', hide);
    return node;
}
window.addEventListener('scroll', () => { if (tooltip) tooltip.hidden = true; iconPopovers.clearHover(); }, true);
window.addEventListener('resize', () => iconPopovers.refresh());
document.addEventListener('pointerdown', event => {
    iconPopovers.outside(event.target);
    if (active && !active.contains(event.target)) { tooltip.hidden = true; active = undefined; }
});
export function releasePaintingIcons(root) {
    iconPopovers.release(root);
    releaseCardIconLayers(root);
    for (const frame of root.querySelectorAll('.PaintingIconFrame')) {
        if (active?.contains(frame)) { tooltip.hidden = true; active = undefined; }
        paintingObserver?.unobserve(frame);
    }
}
export function paintingIcons(values, kind, describe, shared = false) {
    const row = el(undefined, 'CardIconSequence');
    for (const value of values) {
        if (kind === 'goal') {
            const condition = Object.fromEntries(Object.entries({ material: value.material, color: value.color })
                .filter(([, entry]) => entry !== null));
            const goal = createCardIcon(condition, describe(value), goalIconCanvas, null, goalIconPlan(condition), false, shared);
            bindAttribute(goal, 'aria-label', () => cardMessages().describeGoal(value));
            goal.dataset.goalCondition = JSON.stringify(condition);
            iconPopovers.bind(goal, { kind: 'face', face: condition });
            row.append(goal);
        } else {
            row.append(effectGraphic(value, true, shared));
        }
    }
    return row;
}
export function dieFaceIcon(face, lifetime, description) {
    return createCardIcon(face, description, (value, height) => faceCanvas(value, lifetime, height));
}
