import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { runSourceTests } = await import('../../../../scripts/lib/sourceTestRunner.js');
        const declaration = { testFile: 'tests/implementation/version.test.js', source: 'src/version.js',
            files: ['src/version.js'], always: true, changed: true };
        async function fixture(t) {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-sections-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            return output;
        }
        await t.test('不在・不正PlaywrightはホストとWorkerを起動せずblockedを保存する', async t => {
            for (const name of ['missing-mypalette-playwright', 'node:path']) {
                const output = await fixture(t);
                const report = await runSourceTests({ output, shareBrowser: true, env: { ...process.env, MYPALETTE_PLAYWRIGHT_MODULE: name } }, {
                    inspect: async () => [declaration],
                    createHost: () => assert.fail('host must not start'), execute: () => assert.fail('worker must not start'),
                });
                assert.equal(report.status, 'blocked'); assert.equal(report.exitCode, 2);
                assert.ok(report.units.every(unit => unit.status === 'not-run' && /Playwright/.test(unit.reason)));
                assert.equal(JSON.parse(await readFile(path.join(output, 'result.json'))).status, 'blocked');
            }
        });
        await t.test('selected plans execute complete declared sections once and reject incomplete or duplicate plans', async t => {
            const output = await fixture(t);
            const units = ['always', 'changed'].map(section => ({ testFile: declaration.testFile, section, selected: section === 'always',
                status: section === 'always' ? 'planned' : 'not-selected', reason: 'independent selection' }));
            const options = { output, plannedUnits: units, planOnly: true };
            const report = await runSourceTests(options, { inspect: async () => [declaration] });
            assert.deepEqual(report.units.map(u => u.selected), [true, false]);
            for (const plannedUnits of [[units[0]], [units[0], units[0]], [...units, units[0]]])
                await assert.rejects(runSourceTests({ ...options, plannedUnits }, { inspect: async () => [declaration] }), /blocked:/);
        });
        await t.test('execution overrides inherited section and reconciles cases for both sections', async t => {
            const output = await fixture(t), sections = [];
            const report = await runSourceTests({ output, env: { ...process.env, MYPALETTE_TEST_SECTION: 'inspect' } }, {
                inspect: async () => [declaration],
                execute: async (_command, { env }) => {
                    const section = env.MYPALETTE_TEST_SECTION; sections.push(section);
                    const config = JSON.parse(await readFile(env.MYPALETTE_TEST_CONTEXT));
                    assert.equal(config.schemaVersion, 1); assert.equal(config.output, output);
                    await writeFile(env.MYPALETTE_TEST_REPORT, JSON.stringify({ complete: true, tests: [
                        { name: `${declaration.testFile} [${section}]`, nesting: 0, status: 'passed' },
                        { name: 'fixture assertion', nesting: 1, status: 'passed' },
                    ] }));
                    return 0;
                },
            });
            assert.deepEqual(sections, ['always', 'changed']); assert.equal(report.status, 'passed');
            assert.ok(report.units.every(unit => unit.durationMs >= 0 && unit.cases.length === 1));
        });
        for (const failure of ['missing-report', 'early-exit', 'failed-command', 'cleanup']) {
            await t.test(`${failure} cannot pass and later selected sections remain not-run`, async t => {
                const output = await fixture(t); let calls = 0;
                const report = await runSourceTests({ output }, {
                    inspect: async () => [declaration], execute: async (_command, { env }) => {
                        calls++;
                        if (failure === 'failed-command' || failure === 'cleanup') throw Error(failure);
                        if (failure === 'early-exit') await writeFile(env.MYPALETTE_TEST_REPORT, JSON.stringify({ complete: true, tests: [] }));
                        return 0;
                    },
                });
                assert.equal(calls, 1); assert.equal(report.exitCode, 1);
                assert.deepEqual(report.units.map(unit => unit.status), ['failed', 'not-run']);
            });
        }
        await t.test('plan-only never executes and always mode does not call changed', async t => {
            const output = await fixture(t);
            const report = await runSourceTests({ output, section: 'always', planOnly: true }, {
                inspect: async () => [declaration], execute: () => assert.fail('plan execution'),
            });
            assert.equal(report.status, 'planned');
            assert.deepEqual(report.units.map(unit => unit.selected), [true, false]);
        });
        await t.test('actual Node reporter records a declared section and its assertions', async t => {
            const output = await fixture(t);
            const report = await runSourceTests({ output, section: 'always' }, { inspect: async () => [{ ...declaration, changed: false }] });
            assert.equal(report.status, 'passed', JSON.stringify(report));
            assert.equal(report.units[0].cases[0].name, 'ゲーム設定のバージョンが共通ライブラリに接続される');
        });
        await t.test('implementation and requirements are separate; explicit changed sources select no other files', async t => {
            const output = await fixture(t);
            const declarations = [declaration,
                { ...declaration, testFile: 'tests/implementation/other.test.js', source: 'src/other.js' },
                { ...declaration, testFile: 'tests/spec/rules_01_game_flow.test.js', source: null, changed: false }];
            const inspect = async () => declarations;
            const implementation = await runSourceTests({ output, suite: 'implementation', section: 'always', planOnly: true }, { inspect });
            assert.deepEqual(implementation.units.filter(u => u.selected).map(u => u.testFile), [declarations[1].testFile, declaration.testFile]);
            const changed = await runSourceTests({ output, suite: 'implementation', section: 'changed', sources: [declaration.source], planOnly: true }, { inspect });
            assert.deepEqual(changed.units.filter(u => u.selected).map(u => [u.testFile, u.section]), [[declaration.testFile, 'changed']]);
            const spec = await runSourceTests({ output, suite: 'spec', planOnly: true }, { inspect });
            assert.deepEqual(spec.units.filter(u => u.selected).map(u => u.testFile), [declarations[2].testFile]);
            await assert.rejects(runSourceTests({ output, section: 'always', sources: [declaration.source] }, { inspect }), /blocked/);
            await assert.rejects(runSourceTests({ output, section: 'changed', sources: ['src/missing.js'] }, { inspect }), /blocked/);
        });
        await t.test('並列数を制限し、共有ホストは一度だけ起動・終了して各区分の実績を照合する', async t => {
            const output = await fixture(t), connection = { url: 'http://127.0.0.1:12345/MyPalette/', endpoint: 'ws://127.0.0.1:12346/fixture' };
            let active = 0, maximum = 0, created = 0, closed = 0;
            const report = await runSourceTests({ output, section: 'always', concurrency: 3, shareBrowser: true }, {
                inspect: async () => Array.from({ length: 5 }, (_, i) => ({ ...declaration, testFile: `tests/implementation/fixture${i}.test.js`, changed: false })),
                createHost: async () => { created++; return { connection: async () => connection, close: async () => { assert.equal(active, 0); closed++; } }; },
                execute: async (command, { env }) => {
                    active++; maximum = Math.max(maximum, active);
                    assert.deepEqual(JSON.parse(await readFile(env.MYPALETTE_TEST_CONTEXT)).connection, connection);
                    await new Promise(resolve => setTimeout(resolve, 5));
                    await writeFile(env.MYPALETTE_TEST_REPORT, JSON.stringify({ complete: true, tests: [
                        { name: `${command.args.at(-1)} [always]`, nesting: 0, status: 'passed' },
                        { name: 'isolated assertion', nesting: 1, status: 'passed' },
                    ] })); active--; return 0;
                },
            });
            assert.equal(report.status, 'passed'); assert.equal(maximum, 3); assert.equal(created, 1); assert.equal(closed, 1);
            const persisted = JSON.parse(await readFile(path.join(output, 'result.json')));
            assert.equal(persisted.units.filter(u => u.status === 'passed').length, 5);
            assert.equal(persisted.environment.concurrency, 3); assert.equal(persisted.environment.peakConcurrency, 3);
            await assert.rejects(runSourceTests({ output, concurrency: 0 }), /blocked/);
        });
        await t.test('並列失敗後は新規起動せず、既に実行中の区分を回収してホストを閉じる', async t => {
            const { deferred } = await import('../../../helpers/loadOrchestrator.js');
            const output = await fixture(t), failed = deferred(), released = deferred();
            let calls = 0, completed = false;
            const report = await runSourceTests({ output, section: 'always', concurrency: 2, shareBrowser: true }, {
                inspect: async () => Array.from({ length: 4 }, (_, i) => ({ ...declaration, testFile: `tests/implementation/f${i}.test.js`, changed: false })),
                createHost: async () => ({ connection: async () => ({}), close: async () => { assert.equal(completed, true); } }),
                execute: async (command, { env }) => {
                    const index = calls++;
                    if (index === 0) { await released.promise; failed.resolve(); throw Error('fixture failure'); }
                    assert.equal(index, 1); released.resolve(); await failed.promise;
                    await new Promise(resolve => setImmediate(resolve));
                    await writeFile(env.MYPALETTE_TEST_REPORT, JSON.stringify({ complete: true, tests: [
                        { name: `${command.args.at(-1)} [always]`, nesting: 0, status: 'passed' },
                        { name: 'collected assertion', nesting: 1, status: 'passed' },
                    ] })); completed = true; return 0;
                },
            });
            assert.equal(calls, 2); assert.equal(report.status, 'failed'); assert.equal(report.cleanup, 'passed');
            assert.deepEqual(report.units.filter(u => u.selected).map(u => u.status), ['failed', 'passed', 'not-run', 'not-run']);
        });
        await t.test('共有ホストの準備・終了失敗を成功にしない', async t => {
            const output = await fixture(t);
            const report = await runSourceTests({ output, section: 'always', shareBrowser: true }, {
                inspect: async () => [declaration],
                createHost: async () => ({ connection: async () => { throw Error('blocked: host unavailable'); }, close: async () => {} }),
                execute: () => assert.fail('host failed'),
            });
            assert.equal(report.status, 'blocked'); assert.equal(report.cleanup, 'passed');
            assert.equal(report.units.find(u => u.selected).status, 'not-run');
            const cleanup = await runSourceTests({ output, section: 'always', shareBrowser: true }, {
                inspect: async () => [declaration],
                createHost: async () => ({ connection: async () => ({}), close: async () => { throw Error('host cleanup'); } }),
                execute: async (_command, { env }) => {
                    await writeFile(env.MYPALETTE_TEST_REPORT, JSON.stringify({ complete: true, tests: [
                        { name: `${declaration.testFile} [always]`, nesting: 0, status: 'passed' },
                        { name: 'assertion', nesting: 1, status: 'passed' },
                    ] })); return 0;
                },
            });
            assert.equal(cleanup.status, 'failed'); assert.equal(cleanup.cleanup, 'failed');
        });
    },
});
