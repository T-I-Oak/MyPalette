import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
        await t.test('one DataManager owns the MyPalette namespace across callers', async t => {
            const names = [];
            const { gameData } = await loadOrchestrator(t, new URL('../../../src/game/gameData.js', import.meta.url), {
                '../../../GameWorksOAK/src/lib/core/dataManager.js': { DataManager: class { constructor(name) { names.push(name); } } },
            });
            assert.equal(gameData(), gameData()); assert.deepEqual(names, ['MyPalette']);
        });
    },
});
