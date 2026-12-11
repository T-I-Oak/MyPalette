import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeGalleryRecords, loadGalleryRecords, saveGalleryResult } from '../../../src/game/galleryRecords.js';
import { initializeAppVersion } from '../../../src/version.js';
import { readFileSync } from 'node:fs';
import { Game } from '../../../src/game/engine.js';

const result = (requests, progress = []) => ({ journal: {
    requests: requests.map(card => ({ card })), progress: progress.map(card => ({ card })),
} });

test('初期カード・追加入手・返却済みカードを残し、最高ステップを維持する', () => {
    const previous = { unlocked: true, cards: { A01: 2, B01: 3 } };
    const next = mergeGalleryRecords(previous, result(
        [{ id: 'A01', step: 0 }, { id: 'A02', step: 0 }, { id: 'C01', step: 0 }],
        [{ id: 'A01', step: 1 }, { id: 'C01', step: 2 }],
    ));
    assert.deepEqual(next, { unlocked: true, cards: { A01: 2, B01: 3, A02: 0, C01: 2 } });
    assert.deepEqual(previous, { unlocked: true, cards: { A01: 2, B01: 3 } });
});

test('初回終了までは未解放、終了の保存後は再取得でき、他の保存キーを保つ', () => {
    initializeAppVersion();
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const values = new Map([['MyPalette', JSON.stringify({ other: { keep: true } })]]);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    } });
    try {
        assert.deepEqual(loadGalleryRecords(), { unlocked: false, cards: {} });
        saveGalleryResult(result([{ id: 'A01', step: 0 }]));
        assert.deepEqual(loadGalleryRecords(), { unlocked: true, cards: { A01: 0 } });
        saveGalleryResult(result([{ id: 'A01', step: 0 }], [{ id: 'A01', step: 3 }]));
        saveGalleryResult(result([{ id: 'A01', step: 0 }]));
        assert.equal(loadGalleryRecords().cards.A01, 3);
        assert.deepEqual(JSON.parse(values.get('MyPalette')).other, { keep: true });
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
    const records = mergeGalleryRecords({ unlocked: false, cards: {} }, game.result());
    assert.equal(records.unlocked, true);
    assert.equal(records.cards[card.id], 2);
    assert.equal(records.cards[acquired], 0);
    for (const id of initial) assert.ok(id in records.cards);
    assert.equal(Object.keys(records.cards).length, 8);
});
