import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('領域配置・画面矩形・プレイ姿勢の受渡しを各providerへ接続する', async t => {
            const previous = Object.getOwnPropertyDescriptor(globalThis, 'DOMMatrix'), calls = [];
            globalThis.DOMMatrix = class { translate(...args) { calls.push(['translate', ...args]); return this; } rotate() { return this; } scale() { return this; } multiply() { return this; } toFloat64Array() { return new Float64Array(16); } };
            t.after(() => { if (previous) Object.defineProperty(globalThis, 'DOMMatrix', previous); else delete globalThis.DOMMatrix; });
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
            const slot = { x: 3, y: 5 }, rect = { x: 10, y: 20, width: 294, height: 420 };
            const { sceneCardPose } = await loadOrchestrator(t, new URL('../../../src/game/cardSceneLayout.js', import.meta.url), {
                './handLayout.js': { layoutHand: (...args) => { calls.push(['hand', ...args]); return [slot]; } },
                './stockLayout.js': { layoutStock: (...args) => { calls.push(['stock', ...args]); return [slot, slot, slot]; }, stockMetrics: { cardWidth: 294, cardHeight: 420, thickness: 1.5 } },
                './deckLayout.js': { layoutDeck: (...args) => { calls.push(['deck', ...args]); return slot; }, discardScatter: { x: 1, y: 1, angle: 1 } },
                './infoLayout.js': { shippedRect: (...args) => { calls.push(['shipped', ...args]); return rect; } },
            });
            const owner = { logicalWidth: 800, logicalHeight: 600, readScreenRect: value => { calls.push(['rect', value]); return rect; } };
            const screen = { areas: new Map(['hand', 'stock', 'deck', 'discard', 'info'].map(key => [key, owner])) };
            const state = { hand: [{}], stocks: { A: [{}] }, public: { A: 'A01' }, deck: [{}], discard: [{}], shipped: [{}] }, matrix = [1, 2];
            const play = { cardMatrix: id => { assert.equal(id, 'A01'); return matrix; } }, placement = { x: 0, y: 0, angle: 0 };
            for (const area of ['hand', 'stock', 'deck', 'discard', 'shipped']) {
                const pose = sceneCardPose(screen, state, { area, id: 'A01', grade: 'A', index: 0 }, placement, play);
                assert.ok(pose.matrix instanceof Float64Array);
            }
            assert.equal(sceneCardPose(screen, state, { area: 'field', id: 'A01', index: 0 }, placement, play).matrix, matrix);
            assert.ok(calls.some(c => c[0] === 'hand' && c[1] === 800 && c[2] === 600 && c[3] === 1));
            assert.ok(calls.some(c => c[0] === 'stock' && c[1] === 800 && c[2] === 600));
            assert.ok(calls.some(c => c[0] === 'shipped' && c[1] === 800 && c[2] === 600 && c[4] === 1));
            assert.equal(calls.filter(c => c[0] === 'rect').length, 5);
        });
    },
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { cardSceneSnapshot, locateSceneCards } = await import('../../../src/game/cardSceneLayout.js');

        await t.test('snapshots isolate all locations and public cards while locators retain area, index and grade', () => {
            const state = { deck: [{ id: 'A01', step: 0 }], hand: [{ id: 'B01', step: 1 }], field: [], discard: [], shipped: [],
                stocks: { A: [{ id: 'A02', step: 0 }], B: [], C: [] }, public: { A: 'A02', B: null, C: null } };
            const snapshot = cardSceneSnapshot(state);
            const found = locateSceneCards(state);
            assert.deepEqual([...found], [
                ['A01', { id: 'A01', step: 0, area: 'deck', index: 0 }],
                ['B01', { id: 'B01', step: 1, area: 'hand', index: 0 }],
                ['A02', { id: 'A02', step: 0, area: 'stock', index: 0, grade: 'A' }],
            ]);
            state.hand[0].step = 2; state.deck.pop(); state.stocks.A[0].step = 3; state.public.A = null;
            assert.equal(snapshot.hand[0].step, 1); assert.equal(snapshot.deck.length, 1);
            assert.equal(snapshot.stocks.A[0].step, 0); assert.equal(snapshot.public.A, 'A02');
        });
    },
});
