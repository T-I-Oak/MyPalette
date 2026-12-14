import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';

const KEY = 'ui.cardAlignment';
const MIGRATION = { init: () => false };
const listeners = new Set();

export function loadCardAlignment() {
    return new DataManager('MyPalette').getSavedData(KEY, MIGRATION) === true;
}
export function saveCardAlignment(enabled) {
    new DataManager('MyPalette').setSavedData(KEY, enabled);
    for (const listener of listeners) listener(enabled);
}
export function onCardAlignmentChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
