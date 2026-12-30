import { availableParallelism } from 'node:os';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export function testConcurrency(cpus = availableParallelism()) {
    return Math.min(16, Math.max(1, cpus));
}

export function requirePlaywright(env = process.env) {
    const name = env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright';
    let module;
    try { module = require(name); }
    catch (cause) { throw new Error(`blocked: Playwright module unavailable: ${name}`, { cause }); }
    if (!['launch', 'launchServer', 'connect'].every(key => typeof module?.chromium?.[key] === 'function'))
        throw Error(`blocked: Invalid Playwright module: ${name}`);
    return module;
}
