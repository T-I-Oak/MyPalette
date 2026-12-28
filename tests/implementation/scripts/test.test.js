import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { runTestCommand } = await import('../../../scripts/test.cjs');
        await t.test('npm test selects always explicitly and propagates its non-success exit code', async () => {
            let selected;
            const code = await runTestCommand(['always'], { runSourceTests: async options => { selected = options; return { exitCode: 2 }; } });
            assert.equal(selected.section, 'always'); assert.equal(selected.suite, 'implementation'); assert.equal(code, 2);
            await assert.rejects(runTestCommand(['always', '--skip']), /blocked/);
        });
        await t.test('spec is separate and changed can target explicit source files', async () => {
            let selected;
            const injected = { runSourceTests: async options => { selected = options; return { exitCode: 0 }; } };
            await runTestCommand(['spec'], injected); assert.equal(selected.suite, 'spec'); assert.equal(selected.section, 'all');
            await runTestCommand(['changed', 'src/game/diceEffectSelection.js'], injected);
            assert.equal(selected.suite, 'implementation'); assert.equal(selected.section, 'changed');
            assert.deepEqual(selected.sources, ['src/game/diceEffectSelection.js']);
        });
    },
});
