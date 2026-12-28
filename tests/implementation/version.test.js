import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { initializeAppVersion } = await import("../../src/version.js");

        const { getAppVersion } = await import("../../../GameWorksOAK/src/lib/utils/env.js");

        await t.test('ゲーム設定のバージョンが共通ライブラリに接続される', async () => {
            const packageInfo = JSON.parse((await readFile(new URL('../../package.json', import.meta.url), 'utf8')).replace(/^\uFEFF/, ''));
            assert.equal(initializeAppVersion(), packageInfo.version);
            assert.equal(getAppVersion(), packageInfo.version);
        });
    },
});
