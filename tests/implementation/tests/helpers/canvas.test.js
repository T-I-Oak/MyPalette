import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('Canvas呼出しを記録し、監視対象と上書きしたグローバルを復元する', async () => {
            const { installCanvas } = await import('../../../helpers/canvas.js');
            const keys = ['document', 'window', 'matchMedia', 'getComputedStyle', 'ResizeObserver', 'devicePixelRatio', 'Path2D'];
            const before = keys.map(key => Object.getOwnPropertyDescriptor(globalThis, key)), cleanup = [];
            const { document } = installCanvas({ after: callback => cleanup.push(callback) });
            try {
                const canvas = document.createElement('canvas'), context = canvas.getContext('2d'), image = {};
                context.drawImage(image, 1, 2); assert.deepEqual(context.calls, [['drawImage', image, 1, 2]]);
                assert.equal(context.getImageData(0, 0, 2, 2).data.length, 16);
                assert.throws(() => canvas.getContext('webgl'), /only 2d/);
                const observer = new ResizeObserver(() => {}); observer.observe(canvas); assert.ok(observer.targets.has(canvas));
                observer.disconnect(); assert.equal(observer.targets.size, 0);
            } finally { for (const callback of cleanup) callback(); }
            assert.deepEqual(keys.map(key => Object.getOwnPropertyDescriptor(globalThis, key)), before);
        });
    },
});
