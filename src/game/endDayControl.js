import { needsRerollConfirmation } from './rerollControl.js';
import { showGameConfirmation, createConfirmationControl } from './confirmation.js';

export function endDayConfirmationReason(game) {
    if (needsRerollConfirmation(game)) return 'achievable';
    const s = game.state;
    if (s.rerolls > 0 && s.dice.some(die => !die.used)) return 'canReroll';
    if (s.hand.length > 1 && s.hand.some(card => game.step(card).playEffects.length > 0)) return 'hasPlayEffects';
    return null;
}

export function createEndDayControl({ canEndDay, reason, confirm, execute }) {
    return createConfirmationControl({ canExecute: canEndDay, reason, confirm, execute });
}

export function mountEndDayControl(root, game, blocked, execute) {
    return createEndDayControl({
        canEndDay() {
            const s = game.state;
            return !blocked() && s.phase === 'play' && !s.pending && !s.achievement &&
                !s.rollRequest && !s.recycleRequest && !s.dayEndRequest;
        },
        reason: () => endDayConfirmationReason(game),
        confirm: (message, answer) => showGameConfirmation(root, message, 'finishWork', answer),
        execute,
    });
}
