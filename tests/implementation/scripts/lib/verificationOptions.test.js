import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { parseVerificationOptions } = await import('../../../../scripts/lib/verificationOptions.cjs');
        await t.test('Git selection is the default and plan does not introduce another test section', () => {
            assert.deepEqual(parseVerificationOptions([]), { full: false, plan: false });
            assert.deepEqual(parseVerificationOptions(['--full', '--plan']), { full: true, plan: true });
        });
        await t.test('unknown, duplicate and valueless options are blocked', () => {
            for (const args of [['--skip'], ['--plan', '--plan'], ['--baseline'], ['--manual-results', 'file.json'], ['--base', 'master'], ['--full', 'unexpected']])
                assert.throws(() => parseVerificationOptions(args), /blocked/);
        });
    },
});
