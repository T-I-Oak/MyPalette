import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { createWriteStream } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { execute, stopTree } = require('./verificationRunner.cjs');

// Each worker has its own globals, environment and module cache. Tests do not
// share a JS realm; only the Vite/browser host is shared through connections.
export async function executeSourceTestWorker(stage, options, injected = {}) {
    if (path.resolve(options.cwd) !== path.resolve(process.cwd())) return execute(stage, options);
    const WorkerClass = injected.Worker ?? Worker, stop = injected.stopTree ?? stopTree;
    return new Promise((resolve, reject) => {
        const log = createWriteStream(path.join(options.output, `${stage.name}.log`));
        const childPids = new Map();
        let worker;
        try {
            worker = new WorkerClass(new URL('./sourceTestWorker.js', import.meta.url), {
                workerData: { file: path.resolve(options.cwd, stage.args.at(-1)) }, env: options.env,
                stdout: true, stderr: true,
            });
        } catch (error) { log.on('error', () => {}); log.end(() => reject(error)); return; }
        let complete, completion, failure, stopping, timer;
        const abort = reason => {
            failure ||= reason;
            stopping ??= worker.terminate().catch(error => { failure = error; });
        };
        const onAbort = () => abort(Error('Interrupted'));
        options.signal?.addEventListener('abort', onAbort, { once: true });
        if (options.signal?.aborted) onAbort();
        timer = setTimeout(() => abort(Error(`Timeout after ${options.timeout}ms`)), options.timeout);
        worker.stdout.on('data', data => log.write(data)); worker.stderr.on('data', data => log.write(data));
        log.on('error', error => abort(error));
        worker.on('message', message => {
            if (message.type === 'log') log.write(message.data);
            if (message.type === 'complete') {
                complete = message.exitCode;
                completion = message;
                if (Array.isArray(message.childPids)) for (const pid of childPids.keys())
                    if (!message.childPids.includes(pid)) childPids.delete(pid);
            }
            if (message.type === 'child') childPids.set(message.pid, message.command);
            if (message.type === 'child-closed') childPids.delete(message.pid);
        });
        worker.once('error', error => { failure = error; });
        worker.once('exit', async code => {
            clearTimeout(timer); options.signal?.removeEventListener('abort', onAbort);
            if (stopping) await stopping;
            for (const [pid, command] of childPids) {
                try { await stop({ pid, exitCode: 0 }); } catch (error) { failure = error; }
                failure ||= Object.assign(Error(`Test worker left a child process running: ${command ?? pid}`), { completion });
            }
            await new Promise(done => log.end(done));
            if (failure || code !== 0 || complete !== 0) reject(Object.assign(failure ?? Error(`Test worker exited ${code}; report exit ${complete}`), { exitCode: complete ?? code }));
            else resolve(0);
        });
    });
}

async function runWorker() {
    // Track subprocesses even when a test uses execFile internally. A timeout
    // must not leave those descendants behind after the worker is terminated.
    const children = new Map();
    const { ChildProcess } = require('node:child_process'), spawn = ChildProcess.prototype.spawn;
    ChildProcess.prototype.spawn = function(options) {
        const result = spawn.call(this, options);
        if (this.pid) {
            children.set(this, options.file);
            const pid = this.pid; parentPort.postMessage({ type: 'child', pid, command: options.file });
            this.once('close', () => { children.delete(this); parentPort.postMessage({ type: 'child-closed', pid }); });
        }
        return result;
    };
    syncBuiltinESMExports();
    const { run } = await import('node:test');
    const { default: reporter } = await import('./sourceTestReporter.js');
    let failed = false;
    const events = run({ files: [workerData.file], isolation: 'none' });
    events.on('test:fail', () => { failed = true; });
    for await (const data of reporter(events)) parentPort.postMessage({ type: 'log', data });
    parentPort.ref();
    // esbuild keeps a service process beyond Vite.close(). Its lifetime is the
    // worker's module cache, so release it before the worker's report completes.
    for (const [child, command] of children) if (/esbuild(?:\.exe)?$/i.test(command)) {
        const finished = new Promise(resolve => child.once('close', resolve));
        child.stdin?.destroy(); child.stdout?.destroy(); child.kill(); await finished;
    }
    parentPort.postMessage({ type: 'complete', exitCode: failed ? 1 : 0, childPids: [...children.keys()].map(child => child.pid) });
    parentPort.close();
}
if (!isMainThread && workerData?.file) void runWorker().catch(error => {
    console.error(error); process.exitCode = 1; parentPort.close();
});
