import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { execute } = createRequire(import.meta.url)('../../../../scripts/lib/verificationRunner.cjs');
        const command = (name, source) => ({ name, command: process.execPath, args: ['-e', source] });
        async function fixture(t) {
            const output = await mkdtemp(path.join(tmpdir(), 'mypalette-execute-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            return { output, timeout: 10000, cwd: process.cwd(), env: process.env };
        }
        await t.test('子プロセスのstdout/stderrと終了値を呼出し元へ返す', async t => {
            const config = await fixture(t);
            assert.equal(await execute(command('success', "console.log('out'); console.error('err')"), config), 0);
            const log = await readFile(path.join(config.output, 'success.log'), 'utf8');
            assert.match(log, /out/); assert.match(log, /err/);
            await assert.rejects(execute(command('failure', 'process.exit(7)'), config), error => error.exitCode === 7);
            await assert.rejects(execute({ name: 'spawn', command: 'missing-mypalette-command', args: [] }, config), /ENOENT/);
        });
        for (const reason of ['interrupt', 'timeout']) await t.test(`${reason}は所有子孫を終了し、無関係のサーバーを停止しない`, async t => {
            const config = await fixture(t), controller = new AbortController();
            const server = http.createServer((_, response) => response.end('unrelated'));
            await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
            t.after(() => new Promise(resolve => server.close(resolve)));
            const pidFile = path.join(config.output, 'grandchild.pid');
            const stage = command(reason, `const {spawn}=require('node:child_process'); const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'}); require('node:fs').writeFileSync(${JSON.stringify(pidFile)},String(child.pid)); setInterval(()=>{},1000);`);
            let timer;
            if (reason === 'interrupt') timer = setInterval(async () => {
                try { await readFile(pidFile); controller.abort(); clearInterval(timer); } catch {}
            }, 50);
            try {
                await assert.rejects(execute(stage, { ...config, signal: controller.signal, timeout: reason === 'timeout' ? 1500 : 10000 }), reason === 'timeout' ? /Timeout/ : /Interrupted/);
                const pid = Number(await readFile(pidFile, 'utf8'));
                assert.throws(() => process.kill(pid, 0), /ESRCH/);
                assert.equal(await (await fetch(`http://127.0.0.1:${server.address().port}`)).text(), 'unrelated');
            } finally { clearInterval(timer); }
        });
    },
});
