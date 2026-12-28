import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { inspectSourceTests, createFullPlan } from './sourceTestPlan.js';
import { runSourceTests } from './sourceTestRunner.js';
import { inputFingerprint } from './verificationEvidence.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const { execute } = require('./verificationRunner.cjs');

export async function runFullVerification(options, injected = {}) {
    const output = options.output ?? path.join(root, 'tmp_verification', `${new Date().toISOString().replaceAll(/[:.]/g, '-')}-${process.pid}`);
    await mkdir(output, { recursive: true });
    console.log(`Verification results: ${output}`);
    const dependencies = { inspect: inspectSourceTests, sourceTests: runSourceTests, execute, fingerprint: inputFingerprint,
        prerequisite: async () => {
            const [major, minor] = process.versions.node.split('.').map(Number);
            if (major < 22 || (major === 22 && minor < 12)) throw Error('blocked: Node.js >=22.12 is required');
            try { require.resolve(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright'); }
            catch { throw Error('blocked: Playwright module is required for browser interface tests'); }
        }, ...injected };
    const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    const version = require('../../package.json').version;
    const inputHash = await dependencies.fingerprint(root, fileURLToPath(new URL('../../../GameWorksOAK/src/lib/', import.meta.url)));
    const declarations = await dependencies.inspect();
    const plan = { schemaVersion: 1, version, sourceCommit, inputHash,
        stages: ['prerequisite', 'build', 'source-tests'], units: createFullPlan(declarations) };
    await writeFile(path.join(output, 'plan.json'), JSON.stringify(plan, null, 2));
    if (options.plan) return { status: 'planned', exitCode: 0, output, plan };
    const report = { schemaVersion: 1, version, sourceCommit, inputHash, startedAt: new Date().toISOString(), status: 'running',
        environment: { node: process.version, platform: process.platform, playwrightModule: process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright',
            browserChannel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' },
        stages: plan.stages.map(name => ({ name, status: 'not-run' })) };
    const save = () => writeFile(path.join(output, 'result.json'), JSON.stringify(report, null, 2));
    await save();
    const env = { ...process.env };
    delete env.MYPALETTE_TEST_SECTION; delete env.MYPALETTE_VERIFY_DIST;
    delete env.MYPALETTE_READBACK_BASELINE;
    for (let index = 0; index < report.stages.length; index++) {
        const stage = report.stages[index];
        if (options.signal?.aborted) { report.status = 'interrupted'; break; }
        stage.status = 'running'; stage.startedAt = new Date().toISOString(); const started = performance.now();
        await save();
        try {
            if (stage.name === 'prerequisite') {
                await dependencies.prerequisite();
            } else if (stage.name === 'build') {
                const command = { name: 'build', command: process.execPath, args: ['node_modules/vite/bin/vite.js', 'build'] };
                stage.command = [command.command, ...command.args];
                await dependencies.execute(command, { output, cwd: root, env: { ...env, DEPLOY_BASE_PATH: '/MyPalette/' }, signal: options.signal, timeout: 600000 });
            } else if (stage.name === 'source-tests') {
                const result = await dependencies.sourceTests({ output: path.join(output, 'tests'), env, signal: options.signal, section: 'all', suite: 'all', concurrency: 16, shareBrowser: true },
                    { inspect: async () => declarations });
                stage.result = 'tests/result.json';
                stage.status = result.status;
                if (result.status !== 'passed') { report.status = result.status; break; }
            }
            stage.status = 'passed';
        } catch (error) {
            stage.status = error.message.startsWith('blocked:') ? 'blocked' : options.signal?.aborted ? 'interrupted' : 'failed';
            stage.error = error.message; report.status = stage.status;
            break;
        } finally {
            stage.durationMs = performance.now() - started; stage.finishedAt = new Date().toISOString();
            await save();
        }
    }
    if (report.status === 'running') report.status = 'passed';
    report.finishedAt = new Date().toISOString();
    report.exitCode = ({ passed: 0, failed: 1, blocked: 2, interrupted: 130 })[report.status];
    await save();
    return { ...report, output };
}
