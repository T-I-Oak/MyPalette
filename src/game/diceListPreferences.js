import { gameData } from './gameData.js';

const DICE_LIST_PREFERENCES_KEY = 'ui.diceList';
const DICE_LIST_MIGRATION = {init:() => ({position:null,size:null})};
export function loadDiceListPreferences() {
    return gameData().getSavedData(DICE_LIST_PREFERENCES_KEY, DICE_LIST_MIGRATION);
}
export function saveDiceListPreferences(position,size) {
    gameData().setSavedData(DICE_LIST_PREFERENCES_KEY,{position,size});
}
