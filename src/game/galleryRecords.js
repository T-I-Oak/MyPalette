import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';

const GAME_ID = 'MyPalette';
const KEY = 'gallery';
const MIGRATION = { init: () => ({ unlocked: false, cards: {} }) };

export function mergeGalleryRecords(previous, result) {
    const cards = { ...previous.cards };
    for (const { card } of [...result.journal.requests, ...result.journal.progress]) {
        cards[card.id] = Math.max(cards[card.id] ?? 0, card.step);
    }
    return { unlocked: true, cards };
}

export function loadGalleryRecords() {
    return new DataManager(GAME_ID).getSavedData(KEY, MIGRATION);
}

export function saveGalleryResult(result) {
    const manager = new DataManager(GAME_ID);
    const next = mergeGalleryRecords(manager.getSavedData(KEY, MIGRATION), result);
    manager.setSavedData(KEY, next);
    return next;
}
