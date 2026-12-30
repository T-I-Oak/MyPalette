import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { testConcurrency } = await import('../../../../scripts/lib/testRuntime.js');
        await t.test('利用可能CPU数に追随し、下限1・上限16とする', () => {
            for (const [cpus, expected] of [[0, 1], [1, 1], [2, 2], [8, 8], [20, 16]])
                assert.equal(testConcurrency(cpus), expected);
        });
    },
    async always(t) {
        const { requirePlaywright } = await import('../../../../scripts/lib/testRuntime.js');
        await t.test('既定の開発依存と絶対パスを解決し、不在と不正APIを前提不足にする', async t => {
            const module = requirePlaywright({});
            assert.equal(typeof module.chromium.launchServer, 'function');
            assert.equal(requirePlaywright({ MYPALETTE_PLAYWRIGHT_MODULE: createRequire(import.meta.url).resolve('playwright') }), module);
            assert.throws(() => requirePlaywright({ MYPALETTE_PLAYWRIGHT_MODULE: 'missing-mypalette-playwright' }), /blocked:.*unavailable/);
            assert.throws(() => requirePlaywright({ MYPALETTE_PLAYWRIGHT_MODULE: 'node:path' }), /blocked: Invalid/);
            const directory = await mkdtemp(path.join(tmpdir(), 'palette-module-'));
            t.after(() => rm(directory, { recursive: true, force: true }));
            const file = path.join(directory, 'null.cjs'); await writeFile(file, 'module.exports = null;');
            assert.throws(() => requirePlaywright({ MYPALETTE_PLAYWRIGHT_MODULE: file }), /blocked: Invalid/);
        });
    },
});
