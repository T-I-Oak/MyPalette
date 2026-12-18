import { gameData } from './gameData.js';

const KEY = 'ui.cardAlignment';
const MIGRATION = { init: () => false };
const listeners = new Set();

export function loadCardAlignment() {
    return gameData().getSavedData(KEY, MIGRATION) === true;
}
export function saveCardAlignment(enabled) {
    gameData().setSavedData(KEY, enabled);
    for (const listener of listeners) listener(enabled);
}
export function onCardAlignmentChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
