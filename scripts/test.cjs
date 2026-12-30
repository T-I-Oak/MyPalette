const path = require('node:path');

async function runTestCommand(args = process.argv.slice(2), injected = {}) {
    const mode = args[0] || 'always';
    if (!['always', 'changed', 'all', 'spec'].includes(mode) || (mode !== 'changed' && args.length > 1)) throw Error('blocked: expected always, changed [sources...], all or spec');
    const section = mode === 'spec' ? 'all' : mode, suite = mode === 'spec' ? 'spec' : 'implementation';
    const { runSourceTests } = await import('./lib/sourceTestRunner.js');
    const { testConcurrency } = await import('./lib/testRuntime.js');
    const root = path.resolve(__dirname, '..');
    const sources = mode === 'changed' && args.length > 1 ? [...new Set(args.slice(1).map(file => path.relative(root, path.resolve(root, file)).replaceAll('\\', '/')))] : undefined;
    const output = process.env.MYPALETTE_SOURCE_TEST_OUTPUT || path.join(root, 'tmp_verification', `${new Date().toISOString().replaceAll(/[:.]/g, '-')}-${process.pid}-tests`);
    const env = { ...process.env };
    delete env.MYPALETTE_READBACK_BASELINE;
    console.log(`Test results: ${output}`);
    const report = await (injected.runSourceTests || runSourceTests)({ output, section, suite, sources, env, signal: injected.signal,
        concurrency: testConcurrency(), shareBrowser: section !== 'changed' });
    return report.exitCode;
}
module.exports = { runTestCommand };
if (require.main === module) {
    const controller = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => controller.abort());
    runTestCommand(process.argv.slice(2), { signal: controller.signal }).then(code => { process.exitCode = code; })
        .catch(error => { console.error(error.message); process.exitCode = error.message.startsWith('blocked:') ? 2 : 1; });
}
