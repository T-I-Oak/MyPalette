const fs = require('node:fs');
const path = require('node:path');
const { runVerification } = require('./lib/verificationRunner.cjs');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'tmp_verification', `${new Date().toISOString().replaceAll(/[:.]/g, '-')}-${process.pid}`);
const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => controller.abort());
const env = { ...process.env, DEPLOY_BASE_PATH: '/MyPalette/', MYPALETTE_VERIFY_DIST: '1',
    MYPALETTE_BROWSER_CHANNEL: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',
    MYPALETTE_ACCEPTANCE_EVIDENCE: output };
const conditions = { node: process.version, platform: process.platform, base: env.DEPLOY_BASE_PATH,
    mode: 'production', playwright: env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright', browserChannel: env.MYPALETTE_BROWSER_CHANNEL,
    safariRealDevice: 'unverified', additionalChecks: 'not included' };
console.log(`Verification results: ${output}`);
runVerification({ output, version: require('../package.json').version, conditions, env, cwd: root, signal: controller.signal,
    prerequisite: async () => {
        const [major, minor] = process.versions.node.split('.').map(Number);
        if (major < 22 || (major === 22 && minor < 12)) throw Error('Node.js >=22.12 is required');
        for (const file of ['node_modules/vite/bin/vite.js', '../GameWorksOAK/src/lib/core/i18n.js']) {
            if (!fs.existsSync(path.resolve(root, file))) throw Error(`Missing prerequisite: ${file}`);
        }
        const { chromium } = require(conditions.playwright);
        const browser = await chromium.launch({ channel: conditions.browserChannel, headless: true, timeout: 30000 });
        try { conditions.browserVersion = browser.version(); } finally { await browser.close(); }
    },
    startServer: async () => {
        const { preview } = await import('vite');
        const server = await preview({ root, base: '/MyPalette/', preview: { host: '127.0.0.1', port: 0, open: false } });
        try {
            const url = `http://127.0.0.1:${server.httpServer.address().port}/MyPalette/`;
            const response = await fetch(url, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });
            if (!response.ok || !(await response.text()).includes('<html')) throw Error('Preview readiness check failed');
            return { url, close: () => new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve())) };
        } catch (error) { await new Promise(resolve => server.httpServer.close(resolve)); throw error; }
    },
    stages: [
        { name: 'tests', command: process.execPath, args: ['--test'] },
        { name: 'build', command: process.execPath, args: ['node_modules/vite/bin/vite.js', 'build'] },
        Object.assign(url => ({ name: 'production-startup', command: process.execPath, args: ['scripts/check/checkProductionStartup.cjs', url] }), { stageName: 'production-startup' }),
        Object.assign(url => ({ name: 'browser-interaction', command: process.execPath, args: ['scripts/check/checkBrowserInteraction.cjs', url] }), { stageName: 'browser-interaction' }),
    ],
}).then(code => { process.exitCode = code; }).catch(error => { console.error(error); process.exitCode = 1; });
