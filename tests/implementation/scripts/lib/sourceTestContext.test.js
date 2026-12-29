import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['package.json', 'package-lock.json', 'vite.config.js', 'index.html'],
    async always(t) {
        async function fixture(t, failure) {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-context-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            const calls = [];
            const context = { newPage: async () => { if (failure === 'page') throw Error('page'); return { route: async () => {} }; },
                close: async () => { calls.push('context.close'); if (failure === 'cleanup') throw Error('cleanup'); } };
        const browser = { version: () => 'fixture-browser', newContext: async options => { calls.push(options); if (failure === 'context') throw Error('context'); return { ...context }; },
                close: async () => { calls.push('browser.close'); } };
            const dependencies = {
                createServer: async options => {
                    assert.equal(options.server.port, 0);
                    assert.equal(options.server.host, '127.0.0.1');
                    assert.equal(options.server.watch, null);
                    const resolved = { server: { watch: { ignored: ['product-config'] } } };
                    options.plugins.find(plugin => plugin.name === 'test-read-only').configResolved(resolved);
                    assert.equal(resolved.server.watch, null);
                    assert.equal(options.cacheDir, path.join(output, 'vite-cache'));
                    assert.deepEqual(options.optimizeDeps.entries, ['index.html', 'dev.html']);
                    return { listen: async () => { if (failure === 'listen') throw Error('listen'); },
                        httpServer: { address: () => ({ port: 12345 }) }, close: async () => { calls.push('server.close'); } };
                },
                launch: async () => { if (failure === 'launch') throw Error('launch'); return browser; },
                build: async () => { calls.push('build'); },
                installRoutes: async () => { calls.push('routes'); },
            };
            const { createSourceTestContext } = await import('../../../../scripts/lib/sourceTestContext.js');
            return { api: await createSourceTestContext({ output }, dependencies), calls };
        }
        await t.test('isolated pages use dedicated server, preserve options and close owned resources once', async t => {
            const { api, calls } = await fixture(t);
            const owners = [];
            const owner = { after: callback => owners.push(callback) };
            const first = await api.openPage(owner, { viewport: { width: 1200, height: 800 }, hasTouch: true });
            const second = await api.openPage(owner);
            assert.equal(first.url, 'http://127.0.0.1:12345/MyPalette/');
            assert.notEqual(first, second);
            assert.deepEqual(calls[0], { viewport: { width: 1200, height: 800 }, hasTouch: true });
            await api.serveBuiltAssets(first.page);
            assert.deepEqual(calls.slice(-2), ['build', 'routes']);
            for (const cleanup of owners) await cleanup();
            await api.close(); await api.close();
            assert.equal(calls.filter(value => value === 'context.close').length, 2);
            assert.equal(calls.filter(value => value === 'browser.close').length, 1);
            assert.equal(calls.filter(value => value === 'server.close').length, 1);
        });
        for (const failure of ['listen', 'launch', 'context', 'page']) {
            await t.test(`partial ${failure} failure releases all acquired resources`, async t => {
                const { api, calls } = await fixture(t, failure);
                await assert.rejects(api.openPage(t), new RegExp(failure));
                assert.ok(calls.includes('server.close'));
                if (['context', 'page'].includes(failure)) assert.ok(calls.includes('browser.close'));
                if (failure === 'page') assert.ok(calls.includes('context.close'));
                await api.close();
            });
        }
        await t.test('cleanup failure remains failure and does not prevent other cleanup', async t => {
            const { api, calls } = await fixture(t, 'cleanup');
            await api.openPage({ after() {} });
            await assert.rejects(api.close(), /cleanup/);
            assert.ok(calls.includes('browser.close')); assert.ok(calls.includes('server.close'));
        });
        await t.test('unknown page options fail before allocating resources', async t => {
            const { api, calls } = await fixture(t);
            await assert.rejects(api.openPage(t, { storageState: 'saved.json' }), /Unknown/);
            assert.deepEqual(calls, []);
        });
        await t.test('共有ホストへ接続する利用側は独自のページだけを所有し、ホストを起動・停止しない', async t => {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-shared-client-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            const calls = [], endpoint = 'ws://127.0.0.1:12346/fixture';
            const { createSourceTestContext } = await import('../../../../scripts/lib/sourceTestContext.js');
            const api = await createSourceTestContext({ output, connection: { url: 'http://127.0.0.1:12345/MyPalette/', endpoint } }, {
                createServer: () => assert.fail('client must not start Vite'), launch: () => assert.fail('client must not launch browser'),
                connect: async value => { assert.equal(value, endpoint); return { version: () => 'fixture',
                    newContext: async () => ({ newPage: async () => ({}), close: async () => calls.push('context.close') }),
                    close: async () => calls.push('disconnect') }; },
            });
            const owners = []; const page = await api.openPage({ after: fn => owners.push(fn) });
            assert.equal(page.url, 'http://127.0.0.1:12345/MyPalette/');
            for (const close of owners) await close(); await api.close(); await api.close();
            assert.deepEqual(calls, ['context.close', 'disconnect']);
        });
        await t.test('共有ホストはサーバーとブラウザー本体を一度だけ所有・解放する', async t => {
            const output = await mkdtemp(path.join(tmpdir(), 'palette-shared-host-'));
            t.after(() => rm(output, { recursive: true, force: true }));
            const calls = [], endpoint = 'ws://127.0.0.1:12346/fixture';
            const { createSourceTestContext } = await import('../../../../scripts/lib/sourceTestContext.js');
            const host = await createSourceTestContext({ output, host: true }, {
                createServer: async () => ({ listen: async () => calls.push('listen'), httpServer: { address: () => ({ port: 12345 }) }, close: async () => calls.push('server.close') }),
                launchServer: async options => { assert.equal(options.host, '127.0.0.1'); calls.push('launch'); return { wsEndpoint: () => endpoint, close: async () => calls.push('browserServer.close') }; },
                connect: async value => { assert.equal(value, endpoint); return { version: () => 'fixture', close: async () => calls.push('disconnect') }; },
            });
            assert.deepEqual(await host.connection(), { url: 'http://127.0.0.1:12345/MyPalette/', endpoint });
            await host.connection(); await host.close(); await host.close();
            assert.deepEqual(calls, ['listen', 'launch', 'disconnect', 'browserServer.close', 'server.close']);
        });
    },
});
