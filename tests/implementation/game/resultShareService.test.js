import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {

        const { shareResultImage } = await import("../../../src/game/resultShareService.js");

        const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

        await t.test('desktop copies PNG; desktop-mode iPad shares a file; cancellation is silent', async () => {
            const blob = new Blob(['png'], { type: 'image/png' }); let copied, shared;
            class Item { constructor(data) { this.data = data; } }
            const desktop = { userAgent: 'Windows', clipboard: { write: async data => { copied = data; } } };
            assert.equal(await shareResultImage(blob, 'text', { navigatorRef: desktop, ClipboardItemCtor: Item }), 'copied');
            assert.equal(copied[0].data['image/png'], blob);
            const ipad = { userAgent: 'Macintosh', maxTouchPoints: 5, canShare: () => true, share: async data => { shared = data; } };
            assert.equal(await shareResultImage(blob, 'text', { navigatorRef: ipad }), 'shared');
            assert.equal(shared.files[0].type, 'image/png'); assert.equal(shared.title, 'My Palette'); assert.equal(shared.text, 'text');
            ipad.share = async () => { throw new DOMException('cancel', 'AbortError'); };
            assert.equal(await shareResultImage(blob, 'text', { navigatorRef: ipad }), 'cancelled');
            await assert.rejects(shareResultImage(blob, 'text', { navigatorRef: { userAgent: 'Android' } }));
        });
    },
});
