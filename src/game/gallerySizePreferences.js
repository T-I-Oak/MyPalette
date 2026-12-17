import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';

const KEY = 'ui.gallerySize';
const MIGRATION = { init: () => 'medium' };

export function loadGallerySize() {
    return new DataManager('MyPalette').getSavedData(KEY, MIGRATION);
}

export function saveGallerySize(size) {
    new DataManager('MyPalette').setSavedData(KEY, size);
}
