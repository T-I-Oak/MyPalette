import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('空の専用HTMLを使い、コンポーネント結果とpageerrorを照合する', async () => {
            const { evaluateSource } = await import('../../../helpers/sourcePage.js');
            let route, body, listener, error = false;
            const page = { route: async (url, callback) => { assert.equal(url, 'http://fixture.invalid/MyPalette/'); route = callback; },
                goto: async () => route({ fulfill: async options => { body = options.body; } }),
                on: (name, callback) => { assert.equal(name, 'pageerror'); listener = callback; },
                evaluate: async callback => { if (error) listener(Error('component error')); return callback(); } };
            const context = { openPage: async (owner, options) => { assert.equal(owner, t); assert.deepEqual(options, { reducedMotion: 'reduce' }); return { page, url: 'http://fixture.invalid/MyPalette/' }; } };
            assert.equal(await evaluateSource(t, context, () => 42, { reducedMotion: 'reduce' }), 42);
            assert.match(body, /<!doctype html>/); assert.doesNotMatch(body, /<script/i);
            error = true; await assert.rejects(evaluateSource(t, context, () => 42, { reducedMotion: 'reduce' }), /page errors/);
        });
    },
});
