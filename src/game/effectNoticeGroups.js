// Retain the parent's position until all actual special-face activations are known.
export function createEffectNoticeGroups() {
    const pending = [];
    const parents = new Map();
    return {
        collect(events) {
            for (const event of events) {
                if (event.parentId !== undefined) {
                    parents.get(event.parentId).children.push(event);
                } else {
                    const group = { ...event, children: [] };
                    pending.push(group); parents.set(event.id, group);
                }
            }
            const ready = [];
            while (pending.length) {
                const group = pending[0];
                const expected = group.effects.filter(effect => effect.type === 'activateSpecialFaces').length;
                if (group.children.length < expected) break;
                pending.shift(); parents.delete(group.id); ready.push(group);
            }
            return ready;
        },
        dispose() { pending.length = 0; parents.clear(); },
    };
}
