import { gameData } from './gameData.js';
import { emptyRecords, recordResultDetails } from './personalRecords.js';

const KEY = 'creditRecords';
const MIGRATION = { init: emptyRecords };

export function loadGalleryRecords() {
    return gameData().getSavedData(KEY, MIGRATION);
}

export function resetGalleryRecords() {
    gameData().setSavedData(KEY, emptyRecords());
}

export function saveGalleryResult(result) {
    const manager = gameData();
    const { records, entry } = recordResultDetails(manager.getSavedData(KEY, MIGRATION), result);
    manager.setSavedData(KEY, records);
    return { records, entry };
}
