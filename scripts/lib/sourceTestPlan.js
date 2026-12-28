import { readdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const execute = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));

export async function inspectSourceTests({ root: projectRoot = root } = {}) {
    projectRoot = path.resolve(projectRoot);
    const files = (await readdir(path.join(projectRoot, 'tests'), { recursive: true }))
        .filter(file => file.endsWith('.test.js')).map(file => `tests/${file.replaceAll('\\', '/')}`).sort();
    const groups = [['src', /\.js$/], ['scripts', /\.(?:js|cjs)$/],
        ['tests/helpers', /\.js$/], ['public/data', /\.json$/]];
    const sources = (await Promise.all(groups.map(async ([directory, extension]) =>
        (await readdir(path.join(projectRoot, directory), { recursive: true }))
            .filter(file => extension.test(file)).map(file => `${directory}/${file.replaceAll('\\', '/')}`)))).flat().sort();
    const expected = new Map(), present = new Set(files);
    for (const source of sources) {
        const stem = source.replace(/\.(?:js|cjs|json)$/, '').replace(/^src\//, '');
        const testFile = `tests/implementation/${stem}.test.js`;
        if (expected.has(testFile)) throw Error(`blocked: ambiguous matching test: ${expected.get(testFile)}, ${source}`);
        expected.set(testFile, source);
    }
    for (const [testFile, source] of expected) {
        if (!present.has(testFile)) throw Error(`blocked: source must have exactly one matching test: ${source} -> ${testFile}`);
    }
    const urls = files.map(file => pathToFileURL(path.join(projectRoot, file)).href);
    const source = `const declarations = []; for (const url of ${JSON.stringify(urls)}) {
        const { default: declaration } = await import(url);
        if (!declaration) throw Error('Missing default declaration: ' + url);
        declarations.push(declaration);
    } process.stdout.write(JSON.stringify(declarations));`;
    const env = { ...process.env, MYPALETTE_TEST_SECTION: 'inspect' };
    delete env.MYPALETTE_TEST_CONTEXT;
    let stdout, stderr;
    try {
        ({ stdout, stderr } = await execute(process.execPath, ['--input-type=module', '-e', source],
            { cwd: projectRoot, env, windowsHide: true, timeout: 30000, maxBuffer: 16 * 1024 * 1024 }));
    } catch (error) { throw Error(`blocked: declaration inspection failed: ${error.stderr || error.message}`); }
    if (stderr) throw Error(`blocked: inspect produced stderr: ${stderr}`);
    let declarations;
    try { declarations = JSON.parse(stdout); } catch { throw Error('blocked: inspect produced side effects or invalid metadata'); }
    if (!Array.isArray(declarations) || declarations.length !== files.length ||
        declarations.some((declaration, index) => declaration.testFile !== files[index])) throw Error('blocked: incomplete inspect');
    for (const declaration of declarations) {
        const { testFile, source } = declaration;
        if (typeof declaration.always !== 'boolean' || typeof declaration.changed !== 'boolean' ||
            !declaration.always && !declaration.changed) throw Error(`blocked: invalid section declaration: ${testFile}`);
        if (source === null && /^tests\/spec\/[^/]+\.test\.js$/.test(testFile)) continue;
        if (!expected.has(testFile) || expected.get(testFile) !== source || declarations.filter(item => item.source === source).length !== 1)
            throw Error(`blocked: invalid source/test correspondence: ${source} -> ${testFile}`);
    }
    return declarations;
}

export function createFullPlan(declarations) {
    const seen = new Set();
    return [...declarations].sort((a, b) => a.testFile.localeCompare(b.testFile, 'en')).flatMap(declaration => {
        if (seen.has(declaration.testFile)) throw Error(`Duplicate declaration: ${declaration.testFile}`);
        seen.add(declaration.testFile);
        return ['always', 'changed'].map(section => ({ testFile: declaration.testFile, section,
            selected: declaration[section], reason: declaration[section] ? 'fixed full execution' : 'section absent',
            status: declaration[section] ? 'planned' : 'not-selected' }));
    });
}

export function reconcileSection(unit, report, exitCode) {
    const failures = report?.tests?.filter(test => test.status === 'failed') ?? [];
    if (report?.complete && failures.some(test => test.error?.startsWith('blocked:')) &&
        failures.every(test => test.error?.startsWith('blocked:') || test.failureType === 'subtestsFailed')) {
        return { status: 'blocked', reason: failures.find(test => test.error?.startsWith('blocked:')).error };
    }
    if (exitCode !== 0) return { status: 'failed', reason: `exit ${exitCode}` };
    if (!report?.complete || !Array.isArray(report.tests)) return { status: 'failed', reason: 'missing or incomplete execution report' };
    const parents = report.tests.filter(test => test.nesting === 0);
    const expected = `${unit.testFile} [${unit.section}]`;
    if (parents.length !== 1 || parents[0].name !== expected) return { status: 'failed', reason: 'section invocation mismatch' };
    if (report.tests.some(test => test.status !== 'passed')) return { status: 'failed', reason: 'failed or cancelled assertion/cleanup' };
    if (!report.tests.some(test => test.nesting > 0)) return { status: 'failed', reason: 'section contains no cases' };
    return { status: 'passed', cases: report.tests.filter(test => test.nesting > 0)
        .map(test => ({ ...test, conditionId: `${unit.testFile}#${unit.section}#${test.name}` })) };
}
