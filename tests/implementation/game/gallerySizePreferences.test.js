import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('gallery size owns only its key, initializes medium and delegates saved-value updates', async t => {
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
            const calls = []; let stored;
            const { loadGallerySize, saveGallerySize } = await loadOrchestrator(t, new URL('../../../src/game/gallerySizePreferences.js', import.meta.url), {
                './gameData.js': { gameData: () => ({
                    getSavedData(key, migration) { calls.push(['get', key]); return stored ??= migration.init(); },
                    setSavedData(key, value) { calls.push(['set', key, value]); stored = value; },
                }) },
            });
            assert.equal(loadGallerySize(), 'medium');
            for (const size of ['small', 'medium', 'large']) { saveGallerySize(size); assert.equal(loadGallerySize(), size); }
            assert.ok(calls.every(call => call[1] === 'ui.gallerySize'));
            assert.deepEqual(calls.filter(call => call[0] === 'set'), ['small', 'medium', 'large'].map(size => ['set', 'ui.gallerySize', size]));
        });
    },
});
