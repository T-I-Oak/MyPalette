import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('6.2 混在する獲得は通常候補だけを順に選び、全獲得を一括ロールする', async () => {
            const { readFile } = await import('node:fs/promises');
            const { Game } = await import('../../src/game/engine.js');
            const settings = JSON.parse(await readFile(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));
            const game = new Game(settings, () => .4), before = game.state.dice.length, batches = [], original = game.rollDice;
            game.rollDice = function*(dice, ...args) { batches.push(dice.map(d => d.id)); yield* original.call(this, dice, ...args); };
            game.run(game.effects([{ type: 'gainNormalDice', count: 1, lifetime: 'temporary' },
                { type: 'gainColorDice', count: 1, lifetime: 'permanent', colors: 'orange_blue' },
                { type: 'gainNormalDice', count: 1, lifetime: 'permanent' }, { type: 'gainMaterialDice', count: 2, lifetime: 'temporary', material: 'brush' }]));
            const indices = [];
            while (game.state.pending) { const request = game.state.pending; assert.equal(request.kind, 'candidates'); indices.push(request.acquisitionIndex); game.choose([request.options[0].id]); }
            const gained = game.state.dice.slice(before); assert.deepEqual(indices, [1, 2]); assert.equal(gained.length, 5);
            assert.deepEqual(batches, [gained.map(d => d.id)]); assert.equal(gained.filter(d => d.lifetime === 'temporary').length, 3);
            assert.ok(gained.every(d => d.used === false && Number.isInteger(d.current)));
        });
    }
});
