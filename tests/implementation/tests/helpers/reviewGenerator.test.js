import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['scripts/review', 'scripts/lib', 'src', 'public'],
    async always(t) {
        await t.test('生成先の書込を捕捉し、実ファイルを書き換えず不正な生成器名を拒否する', async () => {
            const { generateReview } = await import('../../../helpers/reviewGenerator.js');
            const file = new URL('../../../../tmp_dice_list_review.html', import.meta.url);
            const before = await readFile(file).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
            const { outputs } = generateReview('createDiceListReview');
            assert.match(outputs.get('tmp_dice_list_review.html'), /<!doctype html>/i);
            if (before) assert.deepEqual(await readFile(file), before);
            else await assert.rejects(access(file), { code: 'ENOENT' });
            assert.throws(() => generateReview('../other'), /Invalid/);
        });
    },
});
