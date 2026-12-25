import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
const require = createRequire(import.meta.url);
const { runVerification } = require('../../../../scripts/lib/verificationRunner.cjs');

const command = (name, source) => ({ name, command: process.execPath, args: ['-e', source] });
async function fixture(run) {
    const output = await mkdtemp(path.join(tmpdir(), 'mypalette-verify-'));
    try { await run(output); } finally { await rm(output, { recursive: true, force: true }); }
}
const options = output => ({ output, version: 'test', conditions: { mode: 'fixture' },
    prerequisite: async () => {}, startServer: async () => ({ url: 'http://127.0.0.1:12345/MyPalette/', close: async () => {} }),
    stages: [command('test', "console.log('test evidence')"), command('build', ''), () => command('browser', '')] });

test('success records stage logs, actual URL and closes only the owned server', () => fixture(async output => {
    const external = http.createServer((_, res) => res.end('external'));
    await new Promise(resolve => external.listen(0, '127.0.0.1', resolve));
    let closed = false;
    try {
        const config = options(output);
        config.startServer = async () => ({ url: `http://127.0.0.1:${external.address().port}/MyPalette/`, close: async () => { closed = true; } });
        config.stages[2] = url => command('browser', `if (${JSON.stringify(url)} !== ${JSON.stringify(`http://127.0.0.1:${external.address().port}/MyPalette/`)}) process.exit(3)`);
        assert.equal(await runVerification(config), 0);
        const report = JSON.parse(await readFile(path.join(output, 'result.json')));
        assert.equal(report.status, 'passed');
        assert.ok(report.stages.every(stage => stage.status === 'passed'));
        assert.match(await readFile(path.join(output, 'test.log'), 'utf8'), /test evidence/);
        assert.ok(closed);
        assert.equal(await (await fetch(`http://127.0.0.1:${external.address().port}`)).text(), 'external');
    } finally { await new Promise(resolve => external.close(resolve)); }
}));

for (const failure of ['stage', 'early', 'spawn', 'prerequisite', 'server', 'cleanup']) {
    test(`${failure} failure remains nonzero with later stages skipped`, () => fixture(async output => {
        const config = options(output);
        let closed = false;
        config.startServer = async () => ({ url: 'http://127.0.0.1:12345/', close: async () => { closed = true; if (failure === 'cleanup') throw Error('cleanup failed'); } });
        if (failure === 'stage') config.stages[2] = () => command('browser', 'process.exit(7)');
        if (failure === 'early') config.stages[0] = command('test', 'process.exit(7)');
        if (failure === 'spawn') config.stages[0] = { name: 'test', command: 'missing-mypalette-command', args: [] };
        if (failure === 'prerequisite') config.prerequisite = async () => { throw Error('Playwright missing'); };
        if (failure === 'server') config.startServer = async () => { throw Error('listen failed'); };
        assert.notEqual(await runVerification(config), 0);
        const report = JSON.parse(await readFile(path.join(output, 'result.json')));
        assert.equal(report.status, 'failed');
        if (['prerequisite', 'spawn', 'early'].includes(failure)) assert.equal(report.stages.at(-1).status, 'skipped');
        if (failure === 'stage') assert.equal(report.stages.at(-1).exitCode, 7);
        if (['stage', 'cleanup'].includes(failure)) assert.ok(closed);
    }));
}

for (const reason of ['interrupt', 'timeout']) {
    test(`${reason} terminates owned child tree and closes server`, () => fixture(async output => {
        const controller = new AbortController();
        const config = options(output);
        let closed = false;
        config.signal = controller.signal;
        config.startServer = async () => ({ url: 'http://127.0.0.1:12345/', close: async () => { closed = true; } });
        const pidFile = path.join(output, 'grandchild.pid');
        config.stages[2] = () => command('browser', `const {spawn}=require('node:child_process'); const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'}); require('node:fs').writeFileSync(${JSON.stringify(pidFile)},String(child.pid)); setInterval(()=>{},1000);`);
        config.timeout = reason === 'timeout' ? 1500 : 10000;
        let timer;
        if (reason === 'interrupt') timer = setInterval(async () => { try { await readFile(pidFile); controller.abort(); clearInterval(timer); } catch {} }, 50);
        try {
            assert.notEqual(await runVerification(config), 0);
            const pid = Number(await readFile(pidFile, 'utf8'));
            assert.throws(() => process.kill(pid, 0), /ESRCH/);
            const report = JSON.parse(await readFile(path.join(output, 'result.json')));
            assert.equal(report.status, reason === 'interrupt' ? 'interrupted' : 'failed');
            assert.ok(closed);
        } finally { clearInterval(timer); }
    }));
}
