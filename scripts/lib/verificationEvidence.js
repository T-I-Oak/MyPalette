import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { collectGitChanges, gitOutput } from './gitChanges.js';

export async function captureVerificationInputs(root, commonRoot = path.resolve(root, '../GameWorksOAK'), env = process.env) {
    const repository = await collectGitChanges({ root });
    const baselineFile = 'dev-data/verification.json';
    let commonBase = null;
    if (await gitOutput(root, ['ls-tree', '--name-only', repository.base, '--', baselineFile])) {
        let configuration;
        try { configuration = JSON.parse(await gitOutput(root, ['show', `${repository.base}:${baselineFile}`])); }
        catch (error) { throw Error(`blocked: invalid verification baseline: ${error.message}`); }
        if (configuration.schemaVersion !== 1 || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(configuration.commonBase)) throw Error('blocked: invalid common baseline commit');
        commonBase = configuration.commonBase;
    }
    const common = await collectGitChanges({ root: commonRoot, baseRef: commonBase ?? 'master', allowUnknownBase: true });
    if (!commonBase) common.fallback = 'common baseline is not recorded at the game merge-base';
    const environment = { node: process.version, executable: process.execPath, platform: process.platform, arch: process.arch };
    for (const key of ['MYPALETTE_PLAYWRIGHT_MODULE', 'MYPALETTE_BROWSER_CHANNEL', 'NODE_OPTIONS', 'PATH', 'TZ', 'LANG', 'CI', 'DEPLOY_BASE_PATH'])
        environment[key] = env[key] ?? null;
    const require = createRequire(path.join(root, 'package.json'));
    for (const name of ['vite', 'rollup', env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright']) {
        try {
            const file = require.resolve(`${name.replaceAll('\\', '/')}/package.json`);
            environment[`package:${name}`] = createHash('sha256').update(await readFile(file)).digest('hex');
        } catch { environment[`package:${name}`] = 'unavailable'; }
    }
    const channel = env.MYPALETTE_BROWSER_CHANNEL || 'msedge';
    if (channel === 'msedge') {
        const executable = process.platform === 'win32' ? path.join(env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe') :
            process.platform === 'darwin' ? '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' : '/opt/microsoft/msedge/msedge';
        try { const info = await stat(executable); environment.browserExecutable = { executable, size: info.size, modifiedAt: info.mtimeMs }; }
        catch { environment.browserExecutable = { executable, status: 'unavailable' }; }
    }
    return { repository, common, environment };
}

export async function checkVerificationResult(file, options = {}) {
    const result = JSON.parse(await readFile(file, 'utf8'));
    if (result.schemaVersion !== 2 || !result.inputs) throw Error('blocked: result lacks current input schema');
    let current;
    try { current = await captureVerificationInputs(result.inputs.repository.root, result.inputs.common.root, options.env ?? process.env); }
    catch (error) { return { status: 'stale', originalStatus: result.status, exitCode: 2, fresh: false, reason: error.message }; }
    const fresh = isDeepStrictEqual(result.inputs, current);
    return { status: fresh ? result.status : 'stale', originalStatus: result.status,
        exitCode: fresh && result.status === 'passed' ? 0 : 2, fresh };
}

export function validateEvidence(requirements, records, input) {
    for (const requirement of requirements) {
        const matches = records.filter(record => record.unit === requirement.unit && record.conditionId === requirement.conditionId && record.kind === requirement.kind);
        const record = matches[0];
        if (matches.length !== 1 || record.status !== 'passed' || record.inputHash !== input.inputHash || record.base !== input.base || record.head !== input.head ||
            !isDeepStrictEqual(record.environment, input.environment) || requirement.kind === 'comparison' && (record.baselineCommit !== input.base || record.baselineCommit === input.head))
            throw Error(`blocked: missing, stale or invalid ${requirement.kind} evidence: ${requirement.conditionId}`);
    }
}

export async function inputFingerprint(root, commonRoot) {
    const hash = createHash('sha256');
    async function tree(directory, prefix) {
        for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
            const name = `${prefix}/${entry.name}`, file = path.join(directory, entry.name);
            if (entry.isDirectory()) await tree(file, name);
            else { hash.update(name); hash.update('\0'); hash.update(await readFile(file)); hash.update('\0'); }
        }
    }
    for (const directory of ['src', 'public', 'scripts', 'tests']) await tree(path.join(root, directory), directory);
    for (const file of ['package.json', 'package-lock.json', 'vite.config.js', 'index.html', 'dev.html']) { hash.update(file); hash.update(await readFile(path.join(root, file))); }
    await tree(commonRoot, 'GameWorksOAK/src/lib');
    return hash.digest('hex');
}
