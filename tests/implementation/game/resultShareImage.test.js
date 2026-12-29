import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/resultShareImage.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets', 'src/game/resultScreen.css', 'src/ui/textures.css', 'src/ui/theme.css'],

    async always(t, context) {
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
