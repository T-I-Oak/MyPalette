import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/paintings'],
async always(t, context) {
        const { prepareImage } = await import("../../../src/game/paintingImages.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        class ImageStub extends EventTarget {
            complete = false;
            naturalWidth = 0;
            decode = () => Promise.resolve();
            classList = { add() { throw new Error('disposed image updated'); }, remove() {} };
            load() { this.complete = true; this.naturalWidth = 10; this.dispatchEvent(new Event('load')); }
        }

        await t.test('絵画取得はload・decode失敗と期限切れを共通代替画像に解決し、中断だけを区別する', async t => {
            const { loadPainting, bindPainting } = await loadOrchestrator(t, new URL('../../../src/game/paintingImages.js', import.meta.url));
            const images = [], canvases = [];
            const oldImage = globalThis.Image, oldDocument = globalThis.document;
            t.after(() => { if (oldImage) globalThis.Image = oldImage; else delete globalThis.Image;
                if (oldDocument) globalThis.document = oldDocument; else delete globalThis.document; });
            globalThis.Image = class extends ImageStub { constructor() { super(); images.push(this); } };
            globalThis.document = { createElement() {
                const canvas = { getContext: () => new Proxy({}, { get: () => () => {} }), toDataURL: () => 'data:image/png;base64,fallback' };
                canvases.push(canvas); return canvas;
            } };
            for (const mode of ['load', 'decode', 'timeout', 'abort']) {
                const controller = new AbortController(), ready = loadPainting('A01', 1, { timeout: 5, signal: controller.signal });
                const image = images.at(-1);
                if (mode === 'load') image.dispatchEvent(new Event('error'));
                if (mode === 'decode') { image.decode = () => Promise.reject(new Error('decode')); image.load(); }
                if (mode === 'abort') controller.abort();
                const result = await ready;
                if (mode === 'abort') assert.deepEqual(result, { status: 'aborted' });
                else { assert.equal(result.status, 'success'); assert.equal(result.image, canvases.at(-1)); assert.equal(result.image.width, 1536); }
            }
            const image = new ImageStub(); image.classList.add = () => {};
            const bound = bindPainting(image, 'A01', 2); image.dispatchEvent(new Event('error'));
            assert.equal((await bound).status, 'success'); assert.equal(image.src, 'data:image/png;base64,fallback');
        });
        await t.test('loadとdecodeの成功だけが描画可能な画像を返す', async () => {
            const image = new ImageStub(), ready = prepareImage(image);
            image.load();
            assert.deepEqual(await ready, { status: 'success', image });
        });

        await t.test('HTML画像の破棄と呼び出し側signalで待機を解除する', async t => {
            const { bindPainting, releasePaintings, paintingReady } = await loadOrchestrator(t,
                new URL('../../../src/game/paintingImages.js', import.meta.url));
            const image = new ImageStub(), root = { querySelectorAll: () => [image] };
            const ready = bindPainting(image, 'A01', 1);
            releasePaintings(root);
            assert.deepEqual(await ready, { status: 'aborted' });
            const controller = new AbortController();
            bindPainting(image, 'A01', 2);
            const waiting = paintingReady(image, controller.signal); controller.abort();
            assert.deepEqual(await waiting, { status: 'aborted' });
            image.load();
        });

        await t.test('失敗確定直後の再結び付けで旧取得が新しい表示を上書きしない', async t => {
            const { bindPainting, releasePaintings } = await loadOrchestrator(t,
                new URL('../../../src/game/paintingImages.js', import.meta.url));
            const image = new ImageStub();
            const old = bindPainting(image, 'A01', 1); image.dispatchEvent(new Event('error'));
            const current = bindPainting(image, 'A01', 2);
            releasePaintings({ querySelectorAll: () => [image] });
            assert.deepEqual(await old, { status: 'load-error' });
            assert.deepEqual(await current, { status: 'aborted' });
            assert.equal(image.src, '/MyPalette/assets/paintings/A01-2.png');
        });
        await t.test('読み込み済みと取得失敗とdecode失敗を区別する', async () => {
            const cached = new ImageStub(); cached.load();
            assert.equal((await prepareImage(cached)).status, 'success');
            const broken = new ImageStub(); broken.complete = true;
            assert.deepEqual(await prepareImage(broken), { status: 'load-error' });
            cached.decode = () => Promise.reject(new Error('decode'));
            assert.deepEqual(await prepareImage(cached), { status: 'decode-error' });
        });
        await t.test('期限はload後のdecodeで延長せず遅延完了を無視する', async () => {
            const image = new ImageStub(); let finish;
            image.decode = () => new Promise(resolve => { finish = resolve; });
            const ready = prepareImage(image, { timeout: 15 }); image.load();
            assert.deepEqual(await ready, { status: 'timeout' }); finish();
        });
        await t.test('中断済み・待機中の中断を区別して終了する', async () => {
            const controller = new AbortController(), image = new ImageStub();
            const ready = prepareImage(image, { signal: controller.signal }); controller.abort();
            assert.deepEqual(await ready, { status: 'aborted' }); image.load();
            assert.deepEqual(await prepareImage(image, { signal: controller.signal }), { status: 'aborted' });
        });
        await t.test('複数の未完了画像を並行して期限内に解放する', async t => {
            t.mock.timers.enable({ apis: ['setTimeout'] });
            const ready = Promise.all(Array.from({ length: 5 }, () => prepareImage(new ImageStub(), { timeout: 20 })));
            t.mock.timers.tick(20);
            const results = await ready;
            assert.ok(results.every(result => result.status === 'timeout'));
        });

        await t.test('decode中の中断後に遅延拒否されても中断結果を保持する', async () => {
            const image = new ImageStub(), controller = new AbortController(); let reject;
            image.decode = () => new Promise((_, fail) => { reject = fail; });
            const ready = prepareImage(image, { signal: controller.signal }); image.load(); controller.abort();
            assert.deepEqual(await ready, { status: 'aborted' });
            reject(new Error('late rejection')); await Promise.resolve();
        });

        await t.test('期限直前のloadでもdecodeの未完了に共通期限を適用する', async t => {
            t.mock.timers.enable({ apis: ['setTimeout'] });
            const image = new ImageStub(); let reject;
            image.decode = () => new Promise((_, fail) => { reject = fail; });
            const ready = prepareImage(image, { timeout: 4000 });
            t.mock.timers.tick(3999); image.load(); t.mock.timers.tick(1);
            assert.deepEqual(await ready, { status: 'timeout' });
            reject(new Error('late decode rejection')); await Promise.resolve();
        });

        await t.test('成功・失敗・中断後は画像のイベント購読をすべて解除する', async () => {
            for (const mode of ['success', 'error', 'abort', 'timeout']) {
                const image = new ImageStub(), active = new Set(), controller = new AbortController();
                const add = image.addEventListener.bind(image), remove = image.removeEventListener.bind(image);
                image.addEventListener = (type, listener) => { active.add(listener); add(type, listener); };
                image.removeEventListener = (type, listener) => { active.delete(listener); remove(type, listener); };
                const ready = prepareImage(image, { signal: controller.signal, timeout: 5 });
                if (mode === 'success') image.load();
                if (mode === 'error') image.dispatchEvent(new Event('error'));
                if (mode === 'abort') controller.abort();
                await ready; assert.equal(active.size, 0, mode);
            }
        });


    }
});
