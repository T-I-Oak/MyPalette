import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';
import { emptyRecords, recordResultDetails } from './personalRecords.js';

const GAME_ID = 'MyPalette';
const KEY = 'creditRecords';
const MIGRATION = { init: emptyRecords };

export function loadGalleryRecords() {
    return new DataManager(GAME_ID).getSavedData(KEY, MIGRATION);
}

export function resetGalleryRecords() {
    new DataManager(GAME_ID).setSavedData(KEY, emptyRecords());
}

export function saveGalleryResult(result) {
    const manager = new DataManager(GAME_ID);
    const { records, entry } = recordResultDetails(manager.getSavedData(KEY, MIGRATION), result);
    manager.setSavedData(KEY, records);
    return { records, entry };
}
