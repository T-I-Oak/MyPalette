import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['package.json'],
    async always(t) {
        await t.test('v0期間の公開履歴は空配列のままにする', async () => {
            const history = JSON.parse(await readFile(new URL('../../../../public/data/update_history.json', import.meta.url), 'utf8'));
            const { version } = JSON.parse(await readFile(new URL('../../../../package.json', import.meta.url), 'utf8'));
            assert.ok(Array.isArray(history)); if (version.startsWith('0.')) assert.deepEqual(history, []);
        });
    },
});
