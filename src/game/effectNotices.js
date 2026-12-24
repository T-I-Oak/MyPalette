import { effectBody, releasePaintingIcons } from '../cardIcons.js';
import { paintingBlock } from './paintingBlock.js';
import { cardMessages } from './cardMessages.js';
import { createEffectNoticeQueue } from './effectNoticeQueue.js';
import { createEffectNoticeGroups } from './effectNoticeGroups.js';
import { specialNoticeEffects } from './specialNoticeEffects.js';
import './effectNotices.css';

const NOTICE_MOTION_MS = 220;
const above = 'translateY(calc(-100% - 24px))';

export function createEffectNotices(root) {
    const layer = document.createElement('div');
    layer.className = 'EffectNoticeLayer';
    layer.setAttribute('role', 'status'); layer.setAttribute('aria-live', 'polite');
    root.ownerDocument.body.append(layer);
    const groups = new Map(), collector = createEffectNoticeGroups();
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    function remove(event) {
        const record = groups.get(event);
        if (!record) return;
        groups.delete(event); record.animation?.cancel();
        releasePaintingIcons(record.node); record.node.remove();
    }
    function block(event, text) {
        const effects = event.timing === 'special' ? specialNoticeEffects(event.effects) : event.effects;
        const node = paintingBlock(event.timing, effectBody(effects), event.timing === 'special' ? '★' : text[event.timing]);
        node.classList.add('EffectNotice', 'texture-notification', 'texture-paper'); node.dataset.noticeId = event.id;
        return node;
    }
    const queue = createEffectNoticeQueue({
        hide(event) {
            const record = groups.get(event);
            if (reduced()) { remove(event); return; }
            const transform = getComputedStyle(record.node).transform;
            record.animation?.cancel();
            record.node.classList.add('state-leaving'); record.node.setAttribute('aria-hidden', 'true');
            record.animation = record.node.animate([{ transform }, { transform: above }],
                { duration: NOTICE_MOTION_MS, easing: 'ease-in', fill: 'forwards' });
            record.animation.finished.then(() => remove(event), () => remove(event));
        },
        show(event) {
            const text = cardMessages();
            const group = document.createElement('div'); group.className = 'EffectNoticeGroup';
            group.dataset.noticeId = event.id;
            group.append(block(event, text));
            for (const child of event.children) if (child.effects.length) group.append(block(child, text));
            layer.append(group);
            const animation = reduced() ? null : group.animate([{ transform: above }, { transform: 'translateY(0)' }],
                { duration: NOTICE_MOTION_MS, easing: 'ease-out', fill: 'forwards' });
            groups.set(event, { node: group, animation });
        },
    });
    return {
        get busy() { return queue.busy; },
        sync(state, moving) {
            queue.pause(moving);
            queue.enqueue(collector.collect(state.effectNotices.splice(0)));
        },
        dispose() {
            queue.dispose(); collector.dispose();
            for (const event of groups.keys()) remove(event);
            layer.remove();
        },
    };
}
