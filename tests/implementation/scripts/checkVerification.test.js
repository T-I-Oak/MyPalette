import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { checkVerificationCommand } = await import('../../../scripts/checkVerification.cjs');
        await t.test('result checking requires exactly one path and propagates fresh/stale status', async () => {
            for (const args of [[], ['--skip'], ['a.json', 'b.json']]) await assert.rejects(checkVerificationCommand(args), /blocked:/);
            for (const status of ['passed', 'planned', 'failed', 'stale']) {
                const expected = { status, exitCode: status === 'passed' ? 0 : 2 };
                const result = await checkVerificationCommand(['result.json'], { check: async file => { assert.equal(file, 'result.json'); return expected; } });
                assert.deepEqual(result, expected);
            }
        });
    },
});
