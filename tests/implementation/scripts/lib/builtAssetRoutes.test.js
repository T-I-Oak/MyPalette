import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installBuiltAssetRoutes } = await import('../../../../scripts/lib/builtAssetRoutes.cjs');
        await t.test('base and MIME map to exact files, queries do not change asset selection', async t => {
            const root = await mkdtemp(path.join(tmpdir(), 'palette-routes-'));
            t.after(() => rm(root, { recursive: true, force: true }));
            for (const [file, type] of [['index.html', 'text/html'], ['main.js', 'text/javascript'], ['style.css', 'text/css'], ['data.json', 'application/json'], ['art.png', 'image/png'], ['icon.svg', 'image/svg+xml']]) {
                await writeFile(path.join(root, file), `fixture:${file}`);
                let handler, pattern, response;
                await installBuiltAssetRoutes({ route: async (match, callback) => { pattern = match; handler = callback; } }, 'http://127.0.0.1:12345/MyPalette/preview/', { root, enabled: true });
                assert.equal(pattern, 'http://127.0.0.1:12345/MyPalette/preview/**');
                await handler({ request: () => ({ url: () => `http://127.0.0.1:12345/MyPalette/preview/${file === 'index.html' ? '' : file}?v=1` }), fulfill: async result => { response = result; } });
                assert.equal(response.body.toString(), `fixture:${file}`);
                assert.equal(response.contentType, type);
            }
        });
        await t.test('outside paths, other origins, malformed escapes and missing files fail', async t => {
            const root = await mkdtemp(path.join(tmpdir(), 'palette-routes-'));
            t.after(() => rm(root, { recursive: true, force: true }));
            await writeFile(path.join(root, 'index.html'), 'must not be served outside the origin/base');
            let handler;
            await installBuiltAssetRoutes({ route: async (_match, callback) => { handler = callback; } }, 'http://127.0.0.1:12345/MyPalette/', { root, enabled: true });
            for (const url of ['http://127.0.0.1:12345/MyPalette/%2e%2e%2foutside', 'http://127.0.0.1:12345/Other/index.html', 'http://elsewhere/MyPalette/index.html', 'http://127.0.0.1:12345/MyPalette/%ZZ', 'http://127.0.0.1:12345/MyPalette/missing.js']) {
                let fulfilled = false;
                await assert.rejects(handler({ request: () => ({ url: () => url }), fulfill: async () => { fulfilled = true; } }));
                assert.equal(fulfilled, false);
            }
        });
        await t.test('disabled routing never registers a handler', async () => {
            await installBuiltAssetRoutes({ route: () => assert.fail('unexpected registration') }, 'http://localhost/', { enabled: false });
        });
    },
});
