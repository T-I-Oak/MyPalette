import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { inspectSourceTests, createFullPlan, reconcileSection } from './sourceTestPlan.js';
import { executeSourceTestWorker } from './sourceTestWorker.js';
import { requirePlaywright } from './testRuntime.js';
import { availableParallelism, cpus } from 'node:os';

const root = fileURLToPath(new URL('../../', import.meta.url));

export async function runSourceTests({ output, section = 'all', suite = 'all', sources, planOnly = false, signal,
    concurrency = 1, shareBrowser = false, plannedUnits,
    env = process.env, timeout = 600000 }, injected = {}) {
    if (!['always', 'changed', 'all'].includes(section)) throw Error(`blocked: invalid section ${section}`);
    if (!['implementation', 'spec', 'all'].includes(suite)) throw Error(`blocked: invalid suite ${suite}`);
    if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 16) throw Error('blocked: concurrency must be 1..16');
    if (sources && (section !== 'changed' || suite === 'spec' || !Array.isArray(sources) || !sources.length))
        throw Error('blocked: explicit sources require implementation changed tests');
    const dependencies = { inspect: inspectSourceTests, execute: executeSourceTestWorker, ...injected };
    await mkdir(output, { recursive: true });
    const declarations = await dependencies.inspect();
    if (sources?.some(source => !declarations.some(d => d.source === source))) throw Error('blocked: source has no declared implementation test');
    const fullUnits = createFullPlan(declarations);
    if (plannedUnits !== undefined) {
        if (!Array.isArray(plannedUnits) || plannedUnits.length !== fullUnits.length || section !== 'all' || suite !== 'all' || sources)
            throw Error('blocked: incomplete or incompatible selected plan');
        const keys = new Set();
        for (const unit of plannedUnits) {
            const key = `${unit.testFile}#${unit.section}`, declared = fullUnits.find(item => item.testFile === unit.testFile && item.section === unit.section);
            if (keys.has(key) || !declared || typeof unit.selected !== 'boolean' || unit.selected && !declared.selected)
                throw Error('blocked: duplicate or invalid selected section');
            keys.add(key);
        }
    }
    const units = plannedUnits ? plannedUnits.map(unit => ({ ...unit, status: unit.selected ? 'planned' : 'not-selected' })) : fullUnits.map(unit => {
        if (!unit.selected) return unit;
        const declaration = declarations.find(d => d.testFile === unit.testFile);
        const kind = unit.testFile.startsWith('tests/spec/') ? 'spec' : 'implementation';
        const reason = suite !== 'all' && kind !== suite ? 'different requested suite' :
            section !== 'all' && unit.section !== section ? 'different requested section' :
            sources && !sources.includes(declaration.source) ? 'different requested source' : null;
        return reason ? { ...unit, selected: false, status: 'not-selected', reason } : unit;
    });
    const runId = path.basename(output);
    await writeFile(path.join(output, 'plan.json'), JSON.stringify({ schemaVersion: 1, runId, section, suite, sources, declarations, units }, null, 2));
    if (planOnly) return { status: 'planned', units, exitCode: 0 };
    const configuration = { schemaVersion: 1, runId, root, output,
        playwrightModule: env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright',
        browserChannel: env.MYPALETTE_BROWSER_CHANNEL || 'msedge', base: '/MyPalette/' };
    const configFile = path.join(output, 'context.json');
    await writeFile(configFile, JSON.stringify(configuration, null, 2));
    const report = { schemaVersion: 1, runId, section, suite, sources, status: 'running', startedAt: new Date().toISOString(),
        environment: { node: process.version, platform: process.platform, ...configuration },
        units: units.map(unit => ({ ...unit })) };
    let saving = Promise.resolve(), savedAt = -Infinity;
    const save = (force = false) => {
        if (!force && performance.now() - savedAt < 250) return saving;
        savedAt = performance.now(); const snapshot = JSON.stringify(report, null, 2);
        return saving = saving.then(() => writeFile(path.join(output, 'result.json'), snapshot));
    };
    await save(true);
    let stopped = false, next = 0, host, setupError;
    async function runUnit(index) {
        const unit = report.units[index];
        if (!unit.selected) return;
        if (stopped || signal?.aborted) { unit.status = 'not-run'; unit.reason = signal?.aborted ? 'interrupted' : 'previous non-success'; return; }
        const name = `section-${String(index).padStart(4, '0')}`;
        const eventFile = path.join(output, `${name}.json`);
        const command = { name, command: process.execPath, args: ['--test', '--experimental-test-isolation=none', '--test-reporter',
            pathToFileURL(path.join(root, 'scripts/lib/sourceTestReporter.js')).href, unit.testFile] };
        Object.assign(unit, { status: 'running', executor: 'isolated-worker', command: [command.command, ...command.args],
            startedAt: new Date().toISOString(), log: `${name}.log`, executionReport: `${name}.json` });
        const started = performance.now();
        await save();
        console.log(`Source tests: ${unit.testFile} [${unit.section}]`);
        try {
            const childEnv = { ...env, MYPALETTE_TEST_SECTION: unit.section, MYPALETTE_TEST_CONTEXT: configFile,
                MYPALETTE_TEST_REPORT: eventFile };
            delete childEnv.NODE_TEST_CONTEXT;
            unit.exitCode = await dependencies.execute(command, { output, cwd: root, signal, timeout,
                env: childEnv });
            let execution;
            try { execution = JSON.parse(await readFile(eventFile, 'utf8')); }
            catch (error) { unit.reportError = error.message; }
            Object.assign(unit, reconcileSection(unit, execution, unit.exitCode));
            stopped ||= unit.status !== 'passed';
        } catch (error) {
            stopped = true;
            let execution;
            try { execution = JSON.parse(await readFile(eventFile, 'utf8')); } catch {}
            const reconciled = reconcileSection(unit, execution, error.exitCode ?? null);
            Object.assign(unit, { status: signal?.aborted ? 'interrupted' : 'failed', reason: error.message,
                exitCode: error.exitCode ?? null });
            if (execution?.tests) unit.cases = execution.tests.filter(test => test.nesting > 0)
                .map(test => ({ ...test, conditionId: `${unit.testFile}#${unit.section}#${test.name}` }));
            if (!signal?.aborted && reconciled.status === 'blocked') Object.assign(unit, reconciled);
        } finally {
            unit.durationMs = performance.now() - started;
            unit.finishedAt = new Date().toISOString();
            await save();
        }
    }
    report.environment.concurrency = concurrency;
    report.environment.availableParallelism = availableParallelism();
    report.environment.cpuModel = cpus()[0]?.model;
    let active = 0, peak = 0;
    const started = performance.now();
    try {
        if (units.some(unit => unit.selected)) requirePlaywright(env);
        if (shareBrowser && units.some(unit => unit.selected)) {
            const { createSourceTestContext } = await import('./sourceTestContext.js');
            host = await (dependencies.createHost ?? (config => createSourceTestContext({ ...config, host: true })))(configuration);
            configuration.connection = await host.connection();
            await writeFile(configFile, JSON.stringify(configuration, null, 2));
            report.environment.sharedHost = configuration.connection.url;
        }
        await Promise.all(Array.from({ length: concurrency }, async () => {
            while (next < report.units.length) {
                const index = next++;
                if (report.units[index].selected && !stopped && !signal?.aborted) {
                    active++; peak = Math.max(peak, active);
                    try { await runUnit(index); } finally { active--; }
                } else await runUnit(index);
            }
        }));
    } catch (error) {
        setupError = error;
        report.error = error.message;
        for (const unit of report.units) if (unit.status === 'planned') { unit.status = 'not-run'; unit.reason = error.message; }
    } finally {
        try { if (host) await host.close(); report.cleanup = 'passed'; }
        catch (error) { report.cleanup = 'failed'; report.cleanupError = error.message; setupError = error; }
    }
    report.status = setupError ? (setupError.message.startsWith('blocked:') ? 'blocked' : 'failed') : report.units.some(unit => unit.status === 'failed') ? 'failed' :
        report.units.some(unit => unit.status === 'interrupted') || signal?.aborted ? 'interrupted' :
        report.units.some(unit => unit.status === 'blocked') ? 'blocked' : 'passed';
    report.finishedAt = new Date().toISOString();
    report.durationMs = performance.now() - started;
    report.environment.peakConcurrency = peak;
    report.exitCode = report.status === 'passed' ? 0 : report.status === 'interrupted' ? 130 : report.status === 'blocked' ? 2 : 1;
    await save(true);
    return report;
}
