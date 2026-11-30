import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDiceListPreferences, saveDiceListPreferences } from '../../../src/game/diceListPreferences.js';
import { initializeAppVersion } from '../../../src/version.js';

test('共通DataManagerでゲーム名前空間へ保存し、他のキーを保持して再取得できる', () => {
    initializeAppVersion();
    const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
    const values=new Map([['MyPalette',JSON.stringify({other:{keep:true}})]]);
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}});
    try {
        assert.deepEqual(loadDiceListPreferences(),{position:null,size:null});
        saveDiceListPreferences({x:12,y:34},{width:350,height:280});
        const saved=JSON.parse(values.get('MyPalette'));
        assert.deepEqual(saved.other,{keep:true});
        assert.deepEqual(saved['ui.diceList'].d,{position:{x:12,y:34},size:{width:350,height:280}});
        assert.deepEqual(loadDiceListPreferences(),{position:{x:12,y:34},size:{width:350,height:280}});
    } finally {
        if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage;
    }
});
