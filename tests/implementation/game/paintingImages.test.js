import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareImage } from '../../../src/game/paintingImages.js';
import { loadOrchestrator } from '../../helpers/loadOrchestrator.js';

class ImageStub extends EventTarget {
    complete = false;
    naturalWidth = 0;
    decode = () => Promise.resolve();
    classList = { add() { throw new Error('disposed image updated'); }, remove() {} };
    load() { this.complete = true; this.naturalWidth = 10; this.dispatchEvent(new Event('load')); }
}
test('loadとdecodeの成功だけが描画可能な画像を返す', async () => {
    const image = new ImageStub(), ready = prepareImage(image);
    image.load();
    assert.deepEqual(await ready, { status: 'success', image });
});

test('HTML画像の破棄と呼び出し側signalで待機を解除する', async t => {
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

test('失敗確定直後の再結び付けで旧取得が新しい表示を上書きしない', async t => {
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
test('読み込み済みと取得失敗とdecode失敗を区別する', async () => {
    const cached = new ImageStub(); cached.load();
    assert.equal((await prepareImage(cached)).status, 'success');
    const broken = new ImageStub(); broken.complete = true;
    assert.deepEqual(await prepareImage(broken), { status: 'load-error' });
    cached.decode = () => Promise.reject(new Error('decode'));
    assert.deepEqual(await prepareImage(cached), { status: 'decode-error' });
});
test('期限はload後のdecodeで延長せず遅延完了を無視する', async () => {
    const image = new ImageStub(); let finish;
    image.decode = () => new Promise(resolve => { finish = resolve; });
    const ready = prepareImage(image, { timeout: 15 }); image.load();
    assert.deepEqual(await ready, { status: 'timeout' }); finish();
});
test('中断済み・待機中の中断を区別して終了する', async () => {
    const controller = new AbortController(), image = new ImageStub();
    const ready = prepareImage(image, { signal: controller.signal }); controller.abort();
    assert.deepEqual(await ready, { status: 'aborted' }); image.load();
    assert.deepEqual(await prepareImage(image, { signal: controller.signal }), { status: 'aborted' });
});
test('複数の未完了画像を並行して期限内に解放する', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const ready = Promise.all(Array.from({ length: 5 }, () => prepareImage(new ImageStub(), { timeout: 20 })));
    t.mock.timers.tick(20);
    const results = await ready;
    assert.ok(results.every(result => result.status === 'timeout'));
});

test('decode中の中断後に遅延拒否されても中断結果を保持する', async () => {
    const image = new ImageStub(), controller = new AbortController(); let reject;
    image.decode = () => new Promise((_, fail) => { reject = fail; });
    const ready = prepareImage(image, { signal: controller.signal }); image.load(); controller.abort();
    assert.deepEqual(await ready, { status: 'aborted' });
    reject(new Error('late rejection')); await Promise.resolve();
});

test('期限直前のloadでもdecodeの未完了に共通期限を適用する', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const image = new ImageStub(); let reject;
    image.decode = () => new Promise((_, fail) => { reject = fail; });
    const ready = prepareImage(image, { timeout: 4000 });
    t.mock.timers.tick(3999); image.load(); t.mock.timers.tick(1);
    assert.deepEqual(await ready, { status: 'timeout' });
    reject(new Error('late decode rejection')); await Promise.resolve();
});

test('成功・失敗・中断後は画像のイベント購読をすべて解除する', async () => {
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
