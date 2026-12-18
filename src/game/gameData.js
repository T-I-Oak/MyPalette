import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';

let manager;

export function gameData() {
    return manager ??= new DataManager('MyPalette');
}
