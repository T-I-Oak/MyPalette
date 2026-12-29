import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['package.json', 'package-lock.json'],
    async always(t, context) {
        await t.test('real GPU preview paints dice and releases per-face textures/materials plus its renderer', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const source = await (await fetch('./src/game/diceListPreview.js')).text();
                const threeUrl = source.match(/import\s*\*\s*as\s*THREE\s*from\s*["']([^"']+)["']/)[1];
                const THREE = await import(threeUrl), disposed = { texture: 0, material: 0, geometry: 0 };
                for (const [type, key] of [[THREE.Texture, 'texture'], [THREE.Material, 'material'], [THREE.BufferGeometry, 'geometry']]) {
                    const original = type.prototype.dispose;
                    type.prototype.dispose = function () { disposed[key]++; return original.call(this); };
                }
                const { createDiceListPreview } = await import('./src/game/diceListPreview.js');
                const preview = createDiceListPreview(), canvas = document.createElement('canvas');
                const die = { faces: Array.from({ length: 6 }, () => ({ color: 'red', material: 'brush' })), lifetime: 'permanent', current: 0, used: false };
                preview.draw(die, canvas); preview.draw({ ...die, used: true, current: null }, canvas);
                const painted = canvas.getContext('2d').getImageData(0, 0, 144, 144).data.some((value, i) => i % 4 === 3 && value > 0);
                const before = { ...disposed }; preview.dispose();
                return { painted, size: [canvas.width, canvas.height], before, after: disposed };
            });
            assert.equal(result.painted, true); assert.deepEqual(result.size, [144, 144]);
            assert.equal(result.before.texture, 12); assert.equal(result.before.material, 12);
            assert.ok(result.after.geometry > result.before.geometry);
        });
    },
});
