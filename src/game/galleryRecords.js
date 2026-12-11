import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';
import { emptyRecords, recordResult } from './personalRecords.js';

const GAME_ID = 'MyPalette';
const KEY = 'playRecords';
const MIGRATION = { init: emptyRecords };

export function loadGalleryRecords() {
    return new DataManager(GAME_ID).getSavedData(KEY, MIGRATION);
}

export function saveGalleryResult(result) {
    const manager = new DataManager(GAME_ID);
    const next = recordResult(manager.getSavedData(KEY, MIGRATION), result);
    manager.setSavedData(KEY, next);
    return next;
}
