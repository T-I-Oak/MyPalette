import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const pageKeys = ['viewport', 'reducedMotion', 'deviceScaleFactor', 'hasTouch', 'isMobile'];

async function configuration() {
    const file = process.env.MYPALETTE_TEST_CONTEXT;
    if (!file) return {};
    if (!path.isAbsolute(file)) throw Error('blocked: MYPALETTE_TEST_CONTEXT must be absolute');
    const config = JSON.parse(await readFile(file, 'utf8'));
    if (config.schemaVersion !== 1 || config.root !== root || !config.runId ||
        !path.isAbsolute(config.output) || !config.playwrightModule || !config.browserChannel || !config.base) {
        throw Error('blocked: Invalid test context configuration');
    }
    return config;
}

export async function createSourceTestContext(settings = undefined, injected = {}) {
    const config = { root, base: '/MyPalette/',
        playwrightModule: process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright',
        browserChannel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',
        ...(settings ?? await configuration()) };
    let server, browser, browserServer, starting, closed = false, output, buildQueue = Promise.resolve();
    const contexts = new Set(), pages = new Set();
    const builds = new Map();
    const record = { ownerPid: process.pid, startedAt: new Date().toISOString(), executionReport: process.env.MYPALETTE_TEST_REPORT,
        browserChannel: config.browserChannel, pages: [], builds: [], cleanup: 'pending' };
    const save = () => output ? writeFile(path.join(output, 'resources.json'), JSON.stringify(record, null, 2)) : Promise.resolve();
    const dependencies = {
        createServer: async options => {
            let vite;
            const httpServer = createHttpServer((request, response) => {
                if (!vite) { response.statusCode = 503; response.end(); return; }
                vite.middlewares(request, response);
            });
            await new Promise((resolve, reject) => {
                httpServer.once('error', reject);
                httpServer.listen(0, '127.0.0.1', () => { httpServer.removeListener('error', reject); resolve(); });
            });
            try {
                const port = httpServer.address().port;
                vite = await (await import('vite')).createServer({ ...options,
                    server: { ...options.server, port, middlewareMode: true,
                        hmr: { server: httpServer } } });
            } catch (error) {
                await new Promise(resolve => httpServer.close(resolve));
                throw error;
            }
            return { httpServer, watchDisabled: vite.config.server.watch === null,
                listen: async () => {},
                async close() {
                    try {
                        await vite.close();
                    } finally {
                        if (httpServer.listening) await new Promise((resolve, reject) => {
                            httpServer.close(error => error ? reject(error) : resolve());
                            httpServer.closeAllConnections();
                        });
                    }
                },
            };
        },
        launch: options => require(config.playwrightModule).chromium.launch(options),
        launchServer: options => require(config.playwrightModule).chromium.launchServer(options),
        connect: endpoint => require(config.playwrightModule).chromium.connect(endpoint, { timeout: 30000 }),
        build: async options => (await import('vite')).build(options),
        installRoutes: async (page, url, directory) => {
            const { installBuiltAssetRoutes } = require('./builtAssetRoutes.cjs');
            await installBuiltAssetRoutes(page, url, { root: directory, enabled: true });
        },
        ...injected,
    };
    async function closeContext(context) {
        if (!contexts.delete(context)) return;
        await context.close();
    }
    async function close() {
        if (closed) return;
        closed = true;
        record.closeStartedAt = new Date().toISOString();
        const failures = [];
        for (const context of [...contexts]) {
            try { await closeContext(context); } catch (error) { failures.push(error); }
        }
        for (const [name, resource] of [['browser', browser], ['browserServer', browserServer], ['server', server]]) {
            try { if (resource) await resource.close(); } catch (error) { failures.push(error); }
            if (resource) record[`${name}ClosedAt`] = new Date().toISOString();
        }
        record.cleanup = failures.length ? 'failed' : 'passed';
        record.finishedAt = new Date().toISOString();
        record.errors = failures.map(error => error.message);
        try { await save(); } catch (error) { failures.push(error); }
        if (failures.length) throw new AggregateError(failures, `cleanup failed: ${failures.map(error => error.message).join('; ')}`);
    }
    async function start() {
        if (closed) throw Error('Test context is closed');
        starting ??= (async () => {
            const parent = config.output ?? path.join(root, 'tmp_verification');
            await mkdir(parent, { recursive: true });
            output = await mkdtemp(path.join(parent, 'context-'));
            if (config.connection) {
                const url = new URL(config.connection.url), endpoint = new URL(config.connection.endpoint);
                if (url.hostname !== '127.0.0.1' || url.protocol !== 'http:' ||
                    endpoint.hostname !== '127.0.0.1' || endpoint.protocol !== 'ws:') throw Error('blocked: shared test host must be local');
                record.url = config.connection.url;
                record.sharedHost = true;
                browser = await dependencies.connect(config.connection.endpoint);
                record.browserReadyAt = new Date().toISOString();
                record.browserVersion = browser.version();
                await save(); return;
            }
            const cacheDir = path.join(config.output ?? output, 'vite-cache');
            record.cacheDir = cacheDir;
            server = await dependencies.createServer({ root: config.root, base: config.base, cacheDir,
                optimizeDeps: { entries: ['index.html', 'dev.html'] },
                server: { host: '127.0.0.1', port: 0, open: false, watch: null },
                plugins: [{ name: 'test-read-only', enforce: 'pre',
                    // Vite merges a null inline value with the product watch
                    // object. Apply this after resolution so it stays disabled.
                    configResolved(resolved) { resolved.server.watch = null; },
                    configureServer(vite) {
                    vite.middlewares.use((request, response, next) => {
                        if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
                            response.statusCode = 405; response.end('Test server is read-only');
                        } else next();
                    });
                } }],
            });
            await server.listen();
            record.watchDisabled = server.watchDisabled;
            record.serverReadyAt = new Date().toISOString();
            record.url = `http://127.0.0.1:${server.httpServer.address().port}${config.base}`;
            const launchOptions = { channel: config.browserChannel, headless: true, timeout: 30000 };
            if (config.host) {
                browserServer = await dependencies.launchServer({ ...launchOptions, host: '127.0.0.1' });
                browser = await dependencies.connect(browserServer.wsEndpoint());
            } else browser = await dependencies.launch(launchOptions);
            record.browserReadyAt = new Date().toISOString();
            record.browserVersion = browser.version();
            await save();
        })();
        await starting;
    }
    return {
        async connection() {
            if (!config.host) throw Error('Only a run host can provide a shared connection');
            try { await start(); return { url: record.url, endpoint: browserServer.wsEndpoint() }; }
            catch (error) { await close(); throw error; }
        },
        async openPage(t, options = {}) {
            for (const key of Object.keys(options)) if (!pageKeys.includes(key)) throw Error(`Unknown page option: ${key}`);
            try {
                await start();
                const context = await browser.newContext(options);
                contexts.add(context);
                t.after(() => closeContext(context));
                const page = await context.newPage();
                pages.add(page);
                record.pages.push({ url: record.url, test: t.name, options, mode: 'source' });
                await save();
                return { page, url: record.url };
            } catch (error) {
                try { await close(); } catch (cleanup) { throw new AggregateError([error, cleanup], `${error.message}; ${cleanup.message}`); }
                throw error;
            }
        },
        async serveBuiltAssets(page, { base = config.base } = {}) {
            if (!pages.has(page) || closed) throw Error('Page is not owned by this context');
            if (!/^\/(?:[A-Za-z0-9_-]+\/)+$/.test(base)) throw Error('Invalid build base');
            const url = new URL(base, record.url).href;
            const task = buildQueue.then(async () => {
                const directory = path.join(output, `dist-${Buffer.from(base).toString('hex')}`);
                if (!builds.has(base)) builds.set(base, dependencies.build({ root: config.root, base, build: { outDir: directory, emptyOutDir: true }, logLevel: 'warn' }));
                await builds.get(base);
                await dependencies.installRoutes(page, url, directory);
                record.builds.push({ base, url, directory });
                await save();
                return url;
            });
            buildQueue = task;
            return task;
        },
        close,
    };
}
