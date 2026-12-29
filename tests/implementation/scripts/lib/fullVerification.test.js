import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { createFullPlan } = await import('../../../../scripts/lib/sourceTestPlan.js');
        const { runFullVerification } = await import('../../../../scripts/lib/fullVerification.js');
        async function fixture(t) {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-full-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            const calls = [];
            return { output, calls, dependencies: {
                capture: async () => ({ repository: { base: 'before', head: 'after' }, common: {}, environment: { fixture: true } }),
                selection: async declarations => ({ units: createFullPlan(declarations), classifications: [] }),
                inspect: async () => [{ testFile: 'tests/implementation/fixture.test.js', source: 'src/fixture.js', files: ['src/fixture.js'], always: true, changed: true }],
                prerequisite: async () => { calls.push('prerequisite'); },
                execute: async () => { calls.push('build'); },
                sourceTests: async ({ section, suite, plannedUnits }) => { calls.push(section); assert.equal(suite, 'all'); assert.equal(plannedUnits.length, 2); return { status: 'passed' }; },
            } };
        }
        await t.test('plan-only does not build, start browsers or read device evidence', async t => {
            const { output, calls, dependencies } = await fixture(t);
            const report = await runFullVerification({ output, plan: true }, dependencies);
            assert.equal(report.status, 'planned'); assert.deepEqual(calls, []);
        });
        await t.test('normal verification passes only direct changed plus every always to the existing runner', async t => {
            const { output, dependencies } = await fixture(t);
            delete dependencies.selection;
            const declarations = ['a', 'b'].map(name => ({ source: `src/${name}.js`, testFile: `tests/implementation/${name}.test.js`, files: [], always: true, changed: true }));
            declarations.push({ source: null, testFile: 'tests/spec/rules.test.js', files: ['src/a.js'], always: true, changed: true });
            dependencies.inspect = async () => declarations;
            dependencies.capture = async () => ({ repository: { base: 'before', head: 'after', paths: ['src/a.js'], presentFiles: ['src/a.js', 'src/b.js'] }, common: { head: 'common-updated', paths: ['src/library.js'], base: null }, environment: {} });
            dependencies.sourceTests = async ({ plannedUnits }) => {
                assert.deepEqual(plannedUnits.filter(u => u.selected && u.section === 'changed').map(u => u.testFile), ['tests/implementation/a.test.js']);
                assert.equal(plannedUnits.filter(u => u.selected && u.section === 'always').length, 3);
                return { status: 'passed' };
            };
            const report = await runFullVerification({ output }, dependencies);
            assert.equal(report.status, 'passed'); assert.equal(report.stages.some(s => s.name === 'build'), false);
        });
        await t.test('full pipeline builds once and executes both implementation sections and requirements', async t => {
            const { output, calls, dependencies } = await fixture(t);
            const report = await runFullVerification({ output, full: true }, dependencies);
            assert.deepEqual(calls, ['prerequisite', 'build', 'all']); assert.equal(report.exitCode, 0);
            assert.ok(report.stages.every(stage => stage.status === 'passed'));
        });
        await t.test('input changes preserve underlying failures but invalidate success and plan-only snapshots', async t => {
            const { output, dependencies } = await fixture(t); let captures = 0;
            dependencies.capture = async () => ({ repository: { head: ++captures === 1 ? 'old' : 'new' }, common: {}, environment: {} });
            dependencies.sourceTests = async () => ({ status: 'failed' });
            const result = await runFullVerification({ output }, dependencies);
            assert.equal(result.status, 'stale'); assert.equal(result.originalStatus, 'failed'); assert.notEqual(result.exitCode, 0);
            assert.equal(result.stages.find(s => s.name === 'source-tests').status, 'failed');
            captures = 0;
            const planned = await runFullVerification({ output, plan: true }, dependencies);
            assert.equal(planned.status, 'stale'); assert.equal(planned.originalStatus, 'planned');
        });
        await t.test('interruption, missing selected evidence and result persistence failure cannot pass', async t => {
            const { output, calls, dependencies } = await fixture(t), controller = new AbortController(); controller.abort();
            const interrupted = await runFullVerification({ output, signal: controller.signal }, dependencies);
            assert.equal(interrupted.status, 'interrupted'); assert.deepEqual(calls, []);
            const missing = await runFullVerification({ output, evidenceRequirements: [{ unit: 'tests/implementation/fixture.test.js#changed', conditionId: 'device-1', kind: 'device' }] }, dependencies);
            assert.equal(missing.status, 'blocked'); assert.deepEqual(calls, []);
            await rm(path.join(output, 'result.json')); await mkdir(path.join(output, 'result.json'));
            await assert.rejects(runFullVerification({ output }, dependencies));
        });
        await t.test('classification and correspondence failure is saved and cannot be bypassed by full or plan', async t => {
            const { output, dependencies } = await fixture(t);
            dependencies.selection = async () => { throw Error('blocked: unknown file'); };
            const result = await runFullVerification({ output, full: true, plan: true }, dependencies);
            assert.equal(result.status, 'blocked'); assert.equal(result.exitCode, 2);
            assert.match(result.error, /unknown file/);
        });
        await t.test('missing required test environment stays blocked before build', async t => {
            const { output, dependencies } = await fixture(t);
            dependencies.prerequisite = async () => { throw Error('blocked: missing runtime'); };
            const report = await runFullVerification({ output, full: true }, dependencies);
            assert.equal(report.exitCode, 2); assert.equal(report.status, 'blocked');
            assert.equal(report.stages.find(stage => stage.name === 'build').status, 'not-run');
        });
        for (const failure of ['prerequisite', 'build', 'tests']) await t.test(`${failure} failure remains unsuccessful`, async t => {
            const { output, dependencies } = await fixture(t);
            if (failure === 'prerequisite') dependencies.prerequisite = async () => { throw Error('blocked: no runtime'); };
            if (failure === 'build') dependencies.execute = async () => { throw Error('build failure'); };
            if (failure === 'tests') dependencies.sourceTests = async () => ({ status: 'failed' });
            const report = await runFullVerification({ output, full: true }, dependencies);
            assert.notEqual(report.exitCode, 0); assert.notEqual(report.stages.at(-1).status, 'passed');
        });
    },
});
