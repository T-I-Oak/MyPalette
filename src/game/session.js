import { Game } from './engine.js';

export function createGameSession(settings, { random = Math.random, onCandidateAcquired, onEnding, manualStartRoll = false, manualRolls = manualStartRoll, manualDayStart = false, manualRecycle = false, manualDayEnd = false } = {}) {
    const game = new Game(settings, random, { onCandidateAcquired, onEnding, manualRolls, manualDayStart, manualRecycle, manualDayEnd });
    const listeners = new Set();
    const publish = () => { for (const listener of listeners) listener(game); };
    return {
        get game() { return game; },
        dispatch(action) { game.deckEvents = []; action(game); publish(); },
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    };
}
