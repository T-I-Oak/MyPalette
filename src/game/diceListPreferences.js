import { DataManager } from '../../../GameWorksOAK/src/lib/core/dataManager.js';

const DICE_LIST_GAME_ID = 'MyPalette';
const DICE_LIST_PREFERENCES_KEY = 'ui.diceList';
const DICE_LIST_MIGRATION = {init:() => ({position:null,size:null})};
export function loadDiceListPreferences() {
    return new DataManager(DICE_LIST_GAME_ID).getSavedData(DICE_LIST_PREFERENCES_KEY, DICE_LIST_MIGRATION);
}
export function saveDiceListPreferences(position,size) {
    new DataManager(DICE_LIST_GAME_ID).setSavedData(DICE_LIST_PREFERENCES_KEY,{position,size});
}
