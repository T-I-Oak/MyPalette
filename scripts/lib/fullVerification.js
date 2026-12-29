import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { inspectSourceTests } from './sourceTestPlan.js';
import { runSourceTests } from './sourceTestRunner.js';
import { captureVerificationInputs, validateEvidence } from './verificationEvidence.js';
import { readWorkingTree, readBaseTree } from './gitChanges.js';
import { selectTests } from './testSelection.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const { execute } = require('./verificationRunner.cjs');
const exitCodes = { passed: 0, planned: 0, failed: 1, blocked: 2, stale: 2, interrupted: 130 };

export async function runFullVerification(options, injected = {}) {
    const started = performance.now();
    const output = options.output ?? path.join(root, 'tmp_verification', `${new Date().toISOString().replaceAll(/[:.]/g, '-')}-${process.pid}`);
    await mkdir(output, { recursive: true });
    console.log(`Verification results: ${output}`);
    const dependencies = { inspect: inspectSourceTests, sourceTests: runSourceTests, execute, capture: captureVerificationInputs,
        selection: async (declarations, inputs) => selectTests({ declarations, files: await readWorkingTree(inputs.repository),
            baseFiles: await readBaseTree(inputs.repository), changes: inputs.repository.paths, full: Boolean(options.full),
            commonChanged: Boolean(inputs.common.fallback || inputs.common.paths.length) }),
        prerequisite: async () => {
            const [major, minor] = process.versions.node.split('.').map(Number);
            if (major < 22 || (major === 22 && minor < 12)) throw Error('blocked: Node.js >=22.12 is required');
            try { require.resolve(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright'); }
            catch { throw Error('blocked: Playwright module is required for browser interface tests'); }
        }, ...injected };
    const report = { schemaVersion: 2, runId: path.basename(output), startedAt: new Date().toISOString(), status: 'running', stages: [] };
    const save = () => writeFile(path.join(output, 'result.json'), JSON.stringify(report, null, 2));
    await save();
    let plan;
    try {
        report.inputs = await dependencies.capture(root);
        report.environment = report.inputs.environment;
        report.sourceCommit = report.inputs.repository.head;
        report.version = require('../../package.json').version;
        report.inputHash = createHash('sha256').update(JSON.stringify(report.inputs)).digest('hex');
        const declarations = await dependencies.inspect();
        const selection = await dependencies.selection(declarations, report.inputs);
        const units = selection.units.map(unit => ({ ...unit, conditionId: `${unit.testFile}#${unit.section}`,
            command: unit.selected ? [process.execPath, '--test', '--experimental-test-isolation=none', '--test-reporter',
                pathToFileURL(path.join(root, 'scripts/lib/sourceTestReporter.js')).href, unit.testFile] : [] }));
        const selected = units.filter(unit => unit.selected);
        const stages = [...(selected.length ? ['prerequisite'] : []), ...(options.full ? ['build'] : []), 'source-tests'];
        // No current test owns a previous-version comparison or physical-device gate.
        const requirements = options.evidenceRequirements ?? [], conditionIds = new Set();
        for (const requirement of requirements) {
            const key = `${requirement.unit}#${requirement.conditionId}`;
            if (!units.some(unit => unit.conditionId === requirement.unit) || !['comparison', 'device'].includes(requirement.kind) ||
                typeof requirement.conditionId !== 'string' || !requirement.conditionId || conditionIds.has(key)) throw Error('blocked: invalid evidence requirement');
            conditionIds.add(key);
        }
        const evidenceRequirements = requirements.filter(requirement => selected.some(unit => unit.conditionId === requirement.unit));
        report.evidenceRequirements = evidenceRequirements;
        report.evidence = options.evidence ?? [];
        plan = { schemaVersion: 2, runId: report.runId, version: report.version, sourceCommit: report.sourceCommit,
            inputHash: report.inputHash, inputs: report.inputs, full: Boolean(options.full), createdAt: new Date().toISOString(),
            environment: report.environment, ...selection, units, stages, evidenceRequirements };
        report.stages = stages.map(name => ({ name, status: 'not-run' }));
        report.units = units.map(unit => ({ ...unit, status: unit.selected ? 'not-run' : 'not-selected' }));
        await writeFile(path.join(output, 'plan.json'), JSON.stringify(plan, null, 2));
        if (options.plan) report.status = options.signal?.aborted ? 'interrupted' : 'planned';
        else {
            validateEvidence(evidenceRequirements, options.evidence ?? [], { base: report.inputs.repository.base,
                head: report.sourceCommit, inputHash: report.inputHash, environment: report.environment });
            const env = { ...process.env };
            delete env.MYPALETTE_TEST_SECTION; delete env.MYPALETTE_VERIFY_DIST; delete env.MYPALETTE_READBACK_BASELINE;
            for (const stage of report.stages) {
                if (options.signal?.aborted) { report.status = 'interrupted'; break; }
                stage.status = 'running'; stage.startedAt = new Date().toISOString(); const stageStarted = performance.now();
                await save();
                try {
                    if (stage.name === 'prerequisite') await dependencies.prerequisite();
                    else if (stage.name === 'build') {
                        const command = { name: 'build', command: process.execPath, args: ['node_modules/vite/bin/vite.js', 'build'] };
                        stage.command = [command.command, ...command.args];
                        await dependencies.execute(command, { output, cwd: root, env: { ...env, DEPLOY_BASE_PATH: '/MyPalette/' }, signal: options.signal, timeout: 600000 });
                    } else {
                        const result = await dependencies.sourceTests({ output: path.join(output, 'tests'), env, signal: options.signal,
                            section: 'all', suite: 'all', plannedUnits: units, concurrency: 16, shareBrowser: selected.length > 0 },
                        { inspect: async () => declarations });
                        stage.result = 'tests/result.json'; stage.status = result.status;
                        if (result.units) report.units = result.units;
                        if (result.status !== 'passed') { report.status = result.status; break; }
                    }
                    stage.status = 'passed';
                } catch (error) {
                    stage.status = options.signal?.aborted ? 'interrupted' : error.message.startsWith('blocked:') ? 'blocked' : 'failed';
                    stage.error = error.message; report.status = stage.status; break;
                } finally {
                    stage.durationMs = performance.now() - stageStarted; stage.finishedAt = new Date().toISOString(); await save();
                }
            }
            if (report.status === 'running') report.status = 'passed';
        }
    } catch (error) {
        report.status = options.signal?.aborted ? 'interrupted' : error.message.startsWith('blocked:') ? 'blocked' : 'failed';
        report.error = error.message;
        if (!plan) {
            plan = { schemaVersion: 2, runId: report.runId, status: report.status, error: report.error, inputs: report.inputs, units: [] };
            await writeFile(path.join(output, 'plan.json'), JSON.stringify(plan, null, 2));
        }
    }
    if (report.inputs) {
        try {
            const current = await dependencies.capture(root);
            if (!isDeepStrictEqual(current, report.inputs)) {
                report.originalStatus = report.status; report.status = 'stale'; report.staleReason = 'verification inputs changed during execution';
            }
        } catch (error) {
            report.originalStatus = report.status; report.status = 'stale'; report.staleReason = error.message;
        }
    }
    for (const stage of report.stages) if (stage.status === 'not-run') stage.reason = report.error ?? `verification ${report.status}`;
    for (const unit of report.units ?? []) if (unit.status === 'not-run') unit.reason = report.error ?? `verification ${report.status}`;
    report.finishedAt = new Date().toISOString(); report.durationMs = performance.now() - started;
    report.exitCode = exitCodes[report.status] ?? 1;
    await save();
    return { ...report, output, ...(options.plan ? { plan } : {}) };
}
