const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

async function stopTree(child) {
    if (process.platform === 'win32') {
        await new Promise((resolve, reject) => {
            const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
            killer.once('error', reject);
            killer.once('close', code => {
                // A completed child needs no further termination.
                if (code !== 0 && child.exitCode === null) reject(Error(`taskkill failed: ${code}`));
                else resolve();
            });
        });
    } else {
        try { process.kill(-child.pid, 'SIGKILL'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
        // SIGKILL delivery is asynchronous; wait until the whole group is gone
        // so callers can rely on the tree being stopped when this resolves.
        for (;;) {
            try { process.kill(-child.pid, 0); } catch (error) { if (error.code === 'ESRCH') break; throw error; }
            await new Promise(resolve => setTimeout(resolve, 10));
        }
    }
}

function execute(stage, { output, signal, timeout, env, cwd }) {
    return new Promise((resolve, reject) => {
        const log = fs.createWriteStream(path.join(output, `${stage.name}.log`));
        const child = spawn(stage.command, stage.args, { cwd, env, windowsHide: true,
            detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
        let failure, stopping, timer;
        const stop = reason => {
            failure ||= reason;
            if (child.pid && !stopping) stopping = stopTree(child).catch(error => { failure = error; });
        };
        const abort = () => stop(Error('Interrupted'));
        signal?.addEventListener('abort', abort, { once: true });
        if (signal?.aborted) abort();
        timer = setTimeout(() => stop(Error(`Timeout after ${timeout}ms`)), timeout);
        child.stdout.on('data', data => log.write(data));
        child.stderr.on('data', data => log.write(data));
        child.once('error', error => { failure = error; });
        log.on('error', error => stop(error));
        child.once('close', async (code, exitSignal) => {
            clearTimeout(timer);
            signal?.removeEventListener('abort', abort);
            if (stopping) await stopping;
            await new Promise(done => log.end(done));
            if (failure) reject(Object.assign(failure, { exitCode: code, exitSignal }));
            else if (code !== 0) reject(Object.assign(Error(`${stage.name} exited ${code ?? exitSignal}`), { exitCode: code, exitSignal }));
            else resolve(code);
        });
    });
}

async function runVerification({ output, version, conditions, prerequisite, startServer, stages,
    signal, timeout = 600000, env = process.env, cwd = process.cwd() }) {
    fs.mkdirSync(output, { recursive: true });
    const report = { version, conditions, startedAt: new Date().toISOString(), status: 'running',
        stages: stages.map((stage, index) => ({ name: typeof stage === 'function' ? stage.stageName || `browser-${index}` : stage.name, status: 'skipped' })),
        cleanup: 'pending' };
    const save = () => fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(report, null, 2));
    let server;
    save();
    try {
        if (signal?.aborted) throw Error('Interrupted');
        await prerequisite();
        report.prerequisite = 'passed';
        for (let index = 0; index < stages.length; index++) {
            if (signal?.aborted) throw Error('Interrupted');
            if (typeof stages[index] === 'function' && !server) {
                report.server = { status: 'starting' };
                save();
                server = await startServer();
                report.url = server.url;
                report.server = { status: 'passed', url: server.url };
                console.log(`Verification server started: ${server.url}`);
            }
            const stage = typeof stages[index] === 'function' ? stages[index](server.url) : stages[index];
            const result = report.stages[index];
            Object.assign(result, { name: stage.name, command: [stage.command, ...stage.args], status: 'running', log: `${stage.name}.log`, startedAt: new Date().toISOString() });
            save();
            console.log(`Verification: ${stage.name}`);
            try {
                result.exitCode = await execute(stage, { output, signal, timeout, env, cwd });
                result.status = 'passed';
            } catch (error) {
                Object.assign(result, { status: signal?.aborted ? 'interrupted' : 'failed', error: error.message, exitCode: error.exitCode ?? null, exitSignal: error.exitSignal ?? null });
                throw error;
            } finally { result.finishedAt = new Date().toISOString(); save(); }
        }
        report.status = 'passed';
    } catch (error) {
        if (report.prerequisite !== 'passed') report.prerequisite = 'failed';
        if (report.server?.status === 'starting') report.server = { status: 'failed', error: error.message };
        report.status = signal?.aborted ? 'interrupted' : 'failed';
        report.error = error.message;
        console.error(error.message);
    } finally {
        try {
            if (server) { await server.close(); console.log(`Verification server stopped: ${server.url}`); }
            report.cleanup = 'passed';
        } catch (error) { report.cleanup = 'failed'; report.cleanupError = error.message; report.status = 'failed'; }
        report.finishedAt = new Date().toISOString();
        save();
    }
    return report.status === 'passed' ? 0 : report.status === 'interrupted' ? 130 : 1;
}

module.exports = { runVerification };
