import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/palettePresentation.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        const { installCanvas } = await import('../../helpers/canvas.js');
        const { loadOrchestrator, deferred, flushTasks } = await import('../../helpers/loadOrchestrator.js');
        for (const reset of [false, true]) await t.test('roll要求と完了を橋渡しし、reset後の旧完了を捨てる ' + reset, async t => {
            const { root, document } = installCanvas(t); root.className = 'LayoutScreen';
            const fixedLayer = document.createElement('div'), name = document.createElement('div'); name.className = 'LayoutAreaName'; fixedLayer.append(name); root.append(fixedLayer);
            const loading = deferred(), calls = [], graphics = { dispose() {} };
            const { createPalettePresentation } = await loadOrchestrator(t, source, {
                '../dice/DiceGroup.js': { DiceGroup: class { dice = []; fieldScale = 1; roll(ids) { calls.push(['roll', ids]); return loading.promise; } } },
                '../dice/DiceScene.js': { DiceScene: class { travelling = new Set(); renderer = { domElement: document.createElement('canvas') };
                    constructor(host, group, g, changed, options) { assert.equal(g, graphics); assert.deepEqual(options.readSize(), { width: 600, height: 300, pixelRatio: 1 }); }
                    setSelected(ids) { calls.push(['selected', ids]); } resize() {} dispose() { calls.push('scene.dispose'); } } },
                '../dice/resultGraphics.js': { loadResultGraphics: async () => graphics },
                './paletteSnapshot.js': { syncPaletteSnapshot: (group, snapshot) => { group.dice = snapshot.map(d => ({ ...d, state: 'ready' })); } },
                '../icons/render.js': { rerollTicketCanvas: () => document.createElement('canvas'), controlIconElement: () => document.createElement('span'), goalIconCanvas: () => document.createElement('canvas') },
                './diceList.js': { createDiceList: () => ({ update() {}, select() {}, reset: () => calls.push('list.reset'), dispose: () => calls.push('list.dispose') }) },
            });
            const area = { fixedLayer, logicalWidth: 600, logicalHeight: 300, layoutFrame: { scale: 1, fixedScale: 1 } };
            const p = createPalettePresentation(area, root, () => {}, graphics);
            const state = { phase: 'play', rerolls: 2, dice: [{ id: 'D1', faces: [{ color: 'red', material: 'brush' }], current: 0, lifetime: 'permanent', used: false }], rollRequest: { id: 7, status: 'ready', ids: ['D1'] } };
            p.present(state, { selectedDice: [], waiting: false, canChangeAll: () => true, canChangeOne: () => false,
                canStartRoll: () => true, beginRoll: id => calls.push(['begin', id]), completeRoll: (...args) => calls.push(['complete', ...args]) });
            await flushTasks(); assert.deepEqual(calls.find(c => c[0] === 'roll'), ['roll', ['D1']]); assert.ok(calls.some(c => c[0] === 'begin' && c[1] === 7));
            if (reset) p.reset(); const results = [{ id: 'D1', status: 'settled', current: 0 }]; loading.resolve(results); await flushTasks();
            const completions = calls.filter(c => c[0] === 'complete'); assert.equal(completions.length, reset ? 0 : 1);
            if (!reset) assert.deepEqual(completions[0], ['complete', 7, results]);
            p.dispose(); assert.equal(name.hidden, false); assert.equal(root.querySelector('.PaletteViewport'), null); assert.ok(calls.includes('list.dispose'));
        });
    }
});
