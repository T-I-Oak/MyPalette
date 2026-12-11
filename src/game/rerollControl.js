import { showGameConfirmation } from './confirmation.js';
import { matchingDice } from './goals.js';

export function needsRerollConfirmation(game) {
    const { hand, field, dice } = game.state;
    const achievable = card => card.step < 3 && matchingDice(game.step(card).goals, dice);
    return field.some(achievable) || (hand.length > 1 && hand.some(achievable));
}

export function createRerollControl({ canReroll, hasAchievable, confirm, execute }) {
    let pending = null, disposed = false, close;
    return {
        request(id) {
            if (disposed || pending || !canReroll(id)) return;
            if (!hasAchievable()) { execute(id); return; }
            const token = pending = {};
            close = confirm(accepted => {
                if (disposed || pending !== token) return;
                pending = null; close = null;
                if (accepted && canReroll(id)) execute(id);
            });
        },
        dispose() { disposed = true; pending = null; close?.(); },
    };
}

export function mountRerollControl(root, game, blocked, execute) {
    return createRerollControl({
        canReroll(id) {
            const s = game.state;
            return !blocked() && s.phase === 'play' && !s.pending && !s.achievement &&
                !s.rollRequest && !s.recycleRequest && s.rerolls > 0 &&
                s.dice.some(die => !die.used && (id === undefined || die.id === id));
        },
        hasAchievable: () => needsRerollConfirmation(game),
        execute,
        confirm: answer => showGameConfirmation(root, 'achievable', 'reroll', answer),
    });
}
