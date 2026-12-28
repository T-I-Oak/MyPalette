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

module.exports = { execute, stopTree };
