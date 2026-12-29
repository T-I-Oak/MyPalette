import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src/version.js', 'tests/implementation/version.test.js', 'package.json', 'package-lock.json'],
    async always(t) {
        const { executeSourceTestWorker } = await import('../../../../scripts/lib/sourceTestWorker.js');
        async function fixture(t) {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-worker-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            return { output, cwd: process.cwd(), env: { ...process.env, MYPALETTE_TEST_SECTION: 'always', MYPALETTE_TEST_REPORT: path.join(output, 'events.json') }, timeout: 10000 };
        }
        const stage = { name: 'fixture', args: ['tests/implementation/version.test.js'] };
        await t.test('実Worker内で宣言したケースとreportを完了し、呼出し元へログを返す', async t => {
            const options = await fixture(t);
            assert.equal(await executeSourceTestWorker(stage, options), 0);
            const report = JSON.parse(await readFile(options.env.MYPALETTE_TEST_REPORT));
            assert.equal(report.complete, true); assert.ok(report.tests.every(test => test.status === 'passed'));
            assert.match(await readFile(path.join(options.output, 'fixture.log'), 'utf8'), /version\.test\.js \[always\]/);
        });
        await t.test('利用したesbuild serviceはWorkerの終了前に停止する', async t => {
            const options = await fixture(t), file = path.join(options.output, 'service.test.mjs');
            const esbuild = createRequire(import.meta.url).resolve('esbuild');
            await writeFile(file, `import {test} from 'node:test'; import {createRequire} from 'node:module'; const {transform}=createRequire(import.meta.url)(${JSON.stringify(esbuild)}); test('service',async()=>{await transform('const value=1;');});`);
            assert.equal(await executeSourceTestWorker({ name: 'service', args: [file] }, options), 0);
        });
        for (const failure of ['startup', 'incomplete', 'assertion', 'crash', 'timeout', 'interrupt', 'orphan']) await t.test(`${failure}を成功にせず、所有した子だけを回収する`, async t => {
            const options = await fixture(t), controller = new AbortController(), stopped = [];
            let terminated = 0;
            class FakeWorker extends EventEmitter {
                stdout = new PassThrough(); stderr = new PassThrough();
                constructor() {
                    super(); if (failure === 'startup') throw Error('worker startup'); setImmediate(() => {
                        if (failure === 'orphan' || failure === 'timeout' || failure === 'interrupt') this.emit('message', { type: 'child', pid: 12345 });
                        if (failure === 'interrupt') { controller.abort(); return; }
                        if (failure === 'timeout') return;
                        if (failure === 'crash') this.emit('error', Error('worker crashed'));
                        if (failure !== 'incomplete' && failure !== 'crash') this.emit('message', { type: 'complete', exitCode: failure === 'assertion' ? 1 : 0 });
                        this.emit('exit', failure === 'crash' ? 1 : 0);
                    });
                }
                async terminate() { terminated++; setImmediate(() => this.emit('exit', 1)); return 1; }
            }
            await assert.rejects(executeSourceTestWorker(stage, { ...options, signal: controller.signal, timeout: failure === 'timeout' ? 20 : 10000 }, {
                Worker: FakeWorker, stopTree: async child => stopped.push(child.pid),
            }));
            assert.equal(terminated, ['timeout', 'interrupt'].includes(failure) ? 1 : 0);
            assert.deepEqual(stopped, ['orphan', 'timeout', 'interrupt'].includes(failure) ? [12345] : []);
        });
    },
});
