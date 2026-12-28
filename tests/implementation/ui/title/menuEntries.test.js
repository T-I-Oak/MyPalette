import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/title'],
    async always(t) {
        const { loadOrchestrator } = await import('../../../helpers/loadOrchestrator.js');
        await t.test('menu IDs, unlock defaults and artwork URLs connect to shipped assets under the Vite base', async t => {
            const { titleMenuEntries } = await loadOrchestrator(t, new URL('../../../../src/ui/title/menuEntries.js', import.meta.url));
            assert.deepEqual(titleMenuEntries.map(item => [item.id, item.unlocked]), [['start', true], ['records', false], ['gallery', false]]);
            for (const item of titleMenuEntries) {
                assert.ok(item.label.length > 0); assert.ok(item.artwork.startsWith('/MyPalette/assets/title/'));
                await access(new URL('../../../../public/' + item.artwork.slice('/MyPalette/'.length), import.meta.url));
            }
        });
    },
});
