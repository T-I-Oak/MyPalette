import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { runFullVerification } = await import('../../../../scripts/lib/fullVerification.js');
        async function fixture(t) {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-full-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            const calls = [];
            return { output, calls, dependencies: {
                fingerprint: async () => 'fixture-input', inspect: async () => [],
                prerequisite: async () => { calls.push('prerequisite'); },
                execute: async () => { calls.push('build'); },
                sourceTests: async ({ section, suite }) => { calls.push(section); assert.equal(suite, 'all'); return { status: 'passed' }; },
            } };
        }
        await t.test('plan-only does not build, start browsers or read device evidence', async t => {
            const { output, calls, dependencies } = await fixture(t);
            const report = await runFullVerification({ output, plan: true }, dependencies);
            assert.equal(report.status, 'planned'); assert.deepEqual(calls, []);
        });
        await t.test('full pipeline builds once and executes both implementation sections and requirements', async t => {
            const { output, calls, dependencies } = await fixture(t);
            const report = await runFullVerification({ output }, dependencies);
            assert.deepEqual(calls, ['prerequisite', 'build', 'all']); assert.equal(report.exitCode, 0);
            assert.ok(report.stages.every(stage => stage.status === 'passed'));
        });
        await t.test('missing required test environment stays blocked before build', async t => {
            const { output, dependencies } = await fixture(t);
            dependencies.prerequisite = async () => { throw Error('blocked: missing runtime'); };
            const report = await runFullVerification({ output }, dependencies);
            assert.equal(report.exitCode, 2); assert.equal(report.status, 'blocked');
            assert.equal(report.stages.find(stage => stage.name === 'build').status, 'not-run');
        });
        for (const failure of ['prerequisite', 'build', 'tests']) await t.test(`${failure} failure remains unsuccessful`, async t => {
            const { output, dependencies } = await fixture(t);
            if (failure === 'prerequisite') dependencies.prerequisite = async () => { throw Error('blocked: no runtime'); };
            if (failure === 'build') dependencies.execute = async () => { throw Error('build failure'); };
            if (failure === 'tests') dependencies.sourceTests = async () => ({ status: 'failed' });
            const report = await runFullVerification({ output }, dependencies);
            assert.notEqual(report.exitCode, 0); assert.notEqual(report.stages.at(-1).status, 'passed');
        });
    },
});
