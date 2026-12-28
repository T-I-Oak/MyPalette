import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { runVerificationCommand } = await import('../../../scripts/verify.cjs');
        await t.test('verification rejects unsupported selection flags before any work starts', async () => {
            await assert.rejects(runVerificationCommand(['--skip']), /blocked/);
            await assert.rejects(runVerificationCommand(['--only', 'fixture']), /blocked/);
        });
    },
});
