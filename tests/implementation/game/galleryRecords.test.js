import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        const { loadGalleryRecords, saveGalleryResult, resetGalleryRecords } = await import("../../../src/game/galleryRecords.js");

        const { saveGallerySize } = await import("../../../src/game/gallerySizePreferences.js");

        const { DataManager } = await import("../../../../GameWorksOAK/src/lib/core/dataManager.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        const { initializeAppVersion } = await import("../../../src/version.js");

        const { emptyRecords } = await import("../../../src/game/personalRecords.js");

        function loadStore(t, manager) {
            return loadOrchestrator(t, new URL('../../../src/game/galleryRecords.js', import.meta.url), {
                './gameData.js': { gameData: () => manager },
            });
        }

        const result = (requests, progress = []) => ({ fame: 1, day: 1, maxCredit: 3, shipped: [], journal: {
            requests: requests.map(card => ({ card })), progress: progress.map(card => ({ card, fromStep: 0 })), declines: [], credit: null,
        } });

        await t.test('記録全体だけをリセットし、失敗時は保存値を保持、終了結果を1件目として再保存する', t => {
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

        await t.test('初回終了までは未解放、終了の保存後は再取得でき、他の保存キーを保つ', async t => {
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

        await t.test('旧ギャラリーのテスト用履歴を参照せず、新領域を共通初期化しUI設定を保持する', async t => {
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


    }
});
