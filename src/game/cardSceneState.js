export function identityPose() {
    return { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], flip: 0, z: 0 };
}

export class CardSceneState {
    constructor(ids) {
        this.cards = new Map(ids.map(id => [id, { id, pose: identityPose(), opacity: 1, owner: null }]));
        this.motion = null;
    }
    get(id) { return this.cards.get(id); }
    begin(targets, owner) {
        this.motion = { owner, entries: [...targets].map(([id, target]) => {
            const card = this.get(id); card.owner = owner;
            return { card, from: structuredClone(card.pose), target, start: 0, amount: 0 };
        }) };
    }
    sample(progress) {
        for (const entry of this.motion.entries) {
            const { card, from, target, start } = entry;
            const to = target(); entry.amount = typeof progress === 'function' ? progress(card.id) : progress;
            const amount = start === 1 ? 1 : Math.max(0, (entry.amount - start) / (1 - start));
            card.pose = { matrix: from.matrix.map((value, index) => value + (to.matrix[index] - value) * amount),
                flip: from.flip + (to.flip - from.flip) * amount, z: to.z };
            entry.sampled = card.pose;
        }
    }
    retarget() {
        if (!this.motion) return;
        for (const entry of this.motion.entries) {
            // Motion-specific lift and flip are applied after sampling, once per frame.
            entry.from = structuredClone(entry.sampled ?? entry.from);
            entry.start = entry.amount;
        }
    }
    finish() { this.sample(1); this.interrupt(); }
    interrupt() {
        if (!this.motion) return;
        for (const { card } of this.motion.entries) card.owner = null;
        this.motion = null;
    }
    opacity(id, value) {
        this.get(id).opacity = value;
    }
}
