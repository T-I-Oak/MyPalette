import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/icons/render.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        const { iconAspect, controlIconCanvas } = await import(source.href);
        await t.test('列幅と余白から比率を計算し、不正な種別・ピクセル高を拒否する', () => {
            assert.equal(iconAspect({ nodes: [{ kind: 'hand' }, { kind: 'pen', gapBefore: 8 }] }), 144 / 112);
            for (const height of [0, 15, 2049, NaN, 16.5]) assert.throws(() => controlIconCanvas('list', height), /16–2048/);
            assert.throws(() => controlIconCanvas('unknown'), /Unknown control icon/);
        });
    },
    async always(t) {
        await t.test('描画領域をCanvas変換へ渡し、文字・記号の描画APIへ委譲する', async t => {
            const { installCanvas } = await import('../../helpers/canvas.js'); const { document } = installCanvas(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js'); const glyphs = [];
            const { drawIconPlan, controlIconElement } = await loadOrchestrator(t, source, {
                './glyphs.js': { drawGlyphText: (...args) => glyphs.push(args), measureGlyphText: text => String(text).length * 20 },
                './outlineBounds.js': { measuredOutline: () => [0, 0, 100, 100] },
            });
            const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
            drawIconPlan(ctx, { nodes: [{ kind: 'arrow' }] }, 3, 4, 60, 100);
            assert.deepEqual(ctx.calls.slice(0, 2), [['save'], ['translate', 3, 4]]);
            assert.equal(glyphs[0][1], '←'); assert.equal(ctx.calls.filter(c => c[0] === 'save').length, ctx.calls.filter(c => c[0] === 'restore').length);
            const control = controlIconElement('close', 64); assert.equal(control.getAttribute('aria-hidden'), 'true');
            assert.match(control.style['--control-icon-image'], /^url\("data:image\/png/);
        });
    }
});
