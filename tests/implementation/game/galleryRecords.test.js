import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGalleryRecords, saveGalleryResult, resetGalleryRecords } from '../../../src/game/galleryRecords.js';
import { saveGallerySize } from '../../../src/game/gallerySizePreferences.js';
import { DataManager } from '../../../../GameWorksOAK/src/lib/core/dataManager.js';
import { loadOrchestrator } from '../../helpers/loadOrchestrator.js';

function loadStore(t, manager) {
    return loadOrchestrator(t, new URL('../../../src/game/galleryRecords.js', import.meta.url), {
        './gameData.js': { gameData: () => manager },
    });
}
import { initializeAppVersion } from '../../../src/version.js';
import { readFileSync } from 'node:fs';
import { Game } from '../../../src/game/engine.js';
import { emptyRecords, recordResult } from '../../../src/game/personalRecords.js';

const result = (requests, progress = []) => ({ fame: 1, day: 1, maxCredit: 3, shipped: [], journal: {
    requests: requests.map(card => ({ card })), progress: progress.map(card => ({ card, fromStep: 0 })), declines: [], credit: null,
} });

test('記録全体だけをリセットし、失敗時は保存値を保持、終了結果を1件目として再保存する', t => {
    initializeAppVersion();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    let raw = JSON.stringify({ 'ui.cardAlignment': { v: 0, d: true }, 'ui.diceList': { keep: true }, gallery: { legacy: true } });
    let fail = false;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: () => raw, setItem: (_key, value) => { if (fail) throw new Error('quota'); raw = value; },
    } });
    t.after(() => { if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; });
    const finished = result([{ id: 'A01', step: 0 }]);
    saveGalleryResult(finished); const before = raw;
    fail = true; resetGalleryRecords(); assert.equal(raw, before);
    assert.deepEqual(loadGalleryRecords(), emptyRecords());
    saveGallerySize('large');
    assert.equal(raw, before);
    fail = false;
    saveGalleryResult(finished);
    assert.equal(loadGalleryRecords().totalGames, 1);
    const kept = JSON.parse(raw);
    assert.deepEqual(kept['ui.cardAlignment'], { v: 0, d: true });
    assert.deepEqual(kept['ui.diceList'], { keep: true }); assert.deepEqual(kept.gallery, { legacy: true });
    assert.equal(kept.creditRecords.d.totalGames, 1);
    assert.equal(kept['ui.gallerySize'].d, 'large');
});

test('初期カード・追加入手・返却済みカードを残し、最高ステップを維持する', () => {
    const previous = { ...emptyRecords(), unlocked: true, cards: { A01: 2, B01: 3 } };
    const next = recordResult(previous, result(
        [{ id: 'A01', step: 0 }, { id: 'A02', step: 0 }, { id: 'C01', step: 0 }],
        [{ id: 'A01', step: 1 }, { id: 'C01', step: 2 }],
    ));
    assert.equal(next.unlocked, true);
    assert.deepEqual(next.cards, { A01: 2, B01: 3, A02: 0, C01: 2 });
    assert.deepEqual(previous, { ...emptyRecords(), unlocked: true, cards: { A01: 2, B01: 3 } });
});

test('初回終了までは未解放、終了の保存後は再取得でき、他の保存キーを保つ', async t => {
    initializeAppVersion();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const values = new Map([['MyPalette', JSON.stringify({ other: { keep: true } })]]);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    } });
    try {
        const { loadGalleryRecords, saveGalleryResult } = await loadStore(t, new DataManager('MyPalette'));
        assert.deepEqual(loadGalleryRecords(), emptyRecords());
        saveGalleryResult(result([{ id: 'A01', step: 0 }]));
        assert.equal(loadGalleryRecords().unlocked, true);
        assert.deepEqual(loadGalleryRecords().cards, { A01: 0 });
        assert.equal(loadGalleryRecords().totalGames, 1);
        saveGalleryResult(result([{ id: 'A01', step: 0 }], [{ id: 'A01', step: 3 }]));
        saveGalleryResult(result([{ id: 'A01', step: 0 }]));
        assert.equal(loadGalleryRecords().cards.A01, 3);
        assert.deepEqual(JSON.parse(values.get('MyPalette')).other, { keep: true });
    } finally {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else delete globalThis.localStorage;
    }
});

test('旧ギャラリーのテスト用履歴を参照せず、新領域を共通初期化しUI設定を保持する', async t => {
    initializeAppVersion();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    let raw = JSON.stringify({ playRecords: { v: 0, d: { unlocked: true, totalGames: 99 } }, gallery: { v: 0, d: { unlocked: true, cards: { A01: 3 } } },
        'ui.diceList': { v: 0, d: { position: { x: 10, y: 20 }, size: null } } });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: () => raw, setItem: (_key, value) => { raw = value; },
    } });
    try {
        const { loadGalleryRecords, saveGalleryResult } = await loadStore(t, new DataManager('MyPalette'));
        assert.deepEqual(loadGalleryRecords(), emptyRecords());
        assert.deepEqual(loadGalleryRecords(), emptyRecords(), '閲覧・再読込で加算しない');
        const current = JSON.parse(raw);
        assert.equal(current['ui.diceList'].d.position.x, 10);
        assert.deepEqual(current.creditRecords.d, emptyRecords());
        const finished = result([{ id: 'B01', step: 0 }]); finished.maxCredit = 7;
        saveGalleryResult(finished);
        assert.equal(loadGalleryRecords().results[0].maxCredit, 7);
        assert.equal(JSON.parse(raw).playRecords.d.totalGames, 99);
        assert.deepEqual(loadGalleryRecords().cards, { B01: 0 });
        assert.equal(loadGalleryRecords().totalGames, 1);
    } finally {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else delete globalThis.localStorage;
    }
});

test('実ゲームの初期配布とステップ変更・返却・追加入手を終了結果から集計する', () => {
    const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url), 'utf8'));
    const game = new Game(settings, () => .4), state = game.state;
    const initial = game.journal.snapshot().requests.map(event => event.card.id);
    const card = state.hand[0];
    game.run(game.effects([{ type: 'changeCardStep', step: 2 }])); game.choose([card.id]);
    game.run(game.effects([{ type: 'changeCardStep', step: 0 }])); game.choose([card.id]);
    game.run(game.effects([{ type: 'exchangeCards', count: 1 }])); game.choose([card.id]);
    const acquired = state.pending.options[0].id; game.choose([acquired]);
    state.credit = 1;
    for (const die of state.dice) { die.used = false; die.faces[die.current] = { color: 'red', material: 'brush' }; }
    game.endDay();
    assert.equal(state.phase, 'finished');
    const records = recordResult(emptyRecords(), game.result());
    assert.equal(records.unlocked, true);
    assert.equal(records.cards[card.id], 2);
    assert.equal(records.cards[acquired], 0);
    for (const id of initial) assert.ok(id in records.cards);
    assert.equal(Object.keys(records.cards).length, 8);
});
