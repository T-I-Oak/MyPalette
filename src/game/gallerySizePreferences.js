import { gameData } from './gameData.js';

const KEY = 'ui.gallerySize';
const MIGRATION = { init: () => 'medium' };

export function loadGallerySize() {
    return gameData().getSavedData(KEY, MIGRATION);
}

export function saveGallerySize(size) {
    gameData().setSavedData(KEY, size);
}
