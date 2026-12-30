import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/resultShareImage.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('画像準備の失敗箇所と理由を保持し、描画資源を解放する', async t => {
            const { installDom } = await import('../../helpers/dom.js');
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
            installDom(t);
            const originals = new Map();
            for (const [key, value] of Object.entries({ HTMLCanvasElement: class {}, HTMLImageElement: class {},
                Image: class {}, getComputedStyle: () => Object.assign([], { getPropertyValue: () => '' }), XMLSerializer: class { serializeToString() { return '<div/>'; } } })) {
                originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
                Object.defineProperty(globalThis, key, { configurable: true, value });
            }
            t.after(() => { for (const [key, descriptor] of originals) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } });
            document.fonts = { ready: Promise.resolve() };
            const create = document.createElement.bind(document);
            document.createElement = tag => { const element = create(tag); element.cloneNode = () => element; return element; };
            for (const target of ['logo', 'raster']) for (const status of ['timeout', 'load-error', 'decode-error']) {
                let calls = 0, disposed = 0;
                const { createResultShareImage } = await loadOrchestrator(t, source, {
                    './resultCover.js': { createResultCover: () => ({ element: create('div'), draw() {}, dispose() { disposed++; } }) },
                    './paintingImages.js': { paintingReady: () => assert.fail('empty cover'), prepareImage: async () => ({ status: ++calls === (target === 'logo' ? 1 : 2) ? status : 'success' }) },
                    '../appMetadata.js': { APP_COPYRIGHT: { holder: 'fixture', year: 2026, portal: 'fixture' } },
                });
                await assert.rejects(createResultShareImage({}, null, new AbortController().signal), error =>
                    error.message === `Share ${target} unavailable: ${status}` && error.cause.status === status);
                assert.equal(disposed, 1); assert.equal(document.querySelector('.ResultShareStage'), null);
            }
        });
        await t.test('共有用DOMからPNGを生成し、正常・中断の両方で一時DOMを除去する', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                await import('/MyPalette/src/game/resultScreen.css'); await import('/MyPalette/src/ui/textures.css'); await import('/MyPalette/src/ui/theme.css');
                const { createResultShareImage } = await import('/MyPalette/src/game/resultShareImage.js');
                const record = { day: 1, fame: 3, shipped: [] };
                const blob = await createResultShareImage(record, null, new AbortController().signal);
                const image = await createImageBitmap(blob), dimensions = [image.width, image.height]; image.close();
                const successClean = !document.querySelector('.ResultShareStage'); let aborted = false;
                try { await createResultShareImage(record, null, AbortSignal.abort()); } catch (error) { aborted = error.name === 'AbortError'; }
                return { type: blob.type, dimensions, bytes: blob.size > 100, successClean, aborted, abortClean: !document.querySelector('.ResultShareStage') };
            });
            assert.deepEqual(result, { type: 'image/png', dimensions: [1584, 1640], bytes: true, successClean: true, aborted: true, abortClean: true });
        });
    }
});
