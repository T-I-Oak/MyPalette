import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

const source = new URL("../../src/appMetadata.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        await t.test('著作権情報は不変な文字列と正式なポータルURLを持つ', async () => {
            const { APP_COPYRIGHT } = await import(source.href);
            assert.ok(Object.isFrozen(APP_COPYRIGHT));
            assert.deepEqual(Object.keys(APP_COPYRIGHT).sort(), ['holder', 'portal', 'portalUrl', 'year']);
            for (const value of Object.values(APP_COPYRIGHT)) assert.ok(typeof value === 'string' && value.trim());
            assert.match(APP_COPYRIGHT.year, /^\d{4}$/);
            assert.equal(APP_COPYRIGHT.portalUrl, 'https://t-i-oak.github.io/GameWorksOAK/');
        });
    }
});
