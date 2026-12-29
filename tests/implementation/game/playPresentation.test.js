import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/playPresentation.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['package.json', 'package-lock.json'],

    async always(t, context) {
        await t.test('単独イーゼルへのカード接続、完成Textureの差替え、所有資源の解放', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { createPlayPresentation } = await import('/MyPalette/src/game/playPresentation.js');
                const resource = performance.getEntriesByType('resource').find(e => new URL(e.name).pathname.endsWith('/three.js'));
                if (!resource) throw Error('Three module resource missing');
                const THREE = await import(resource.name);
                const updates = [], descriptor = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'image');
                Object.defineProperty(THREE.Texture.prototype, 'image', { ...descriptor, set(value) { updates.push({ texture: this, value }); descriptor.set.call(this, value); } });
                const root = document.createElement('main'); root.className = 'LayoutContent'; root.style.cssText = 'width:800px;height:600px';
                root.innerHTML = '<canvas></canvas><div class="LayoutCorkBoard"></div><div><div class="fixed"><div class="LayoutAreaName"></div></div></div><div class="host"></div><section><div class="GameCardAreaContent"><div class="GameCardSlot"><div class="PaintingCard"></div><div class="GameCardActions"><button>act</button></div></div></div></section>'; document.body.append(root);
                const area = { canvas: root.querySelector('canvas'), fixedLayer: root.querySelector('.fixed'), logicalWidth: 1000, logicalHeight: 800,
                    layoutFrame: { rect: { x: 0, y: 0, width: 800, height: 600 }, scale: 1, fixedScale: 1 }, readScreenRect: rect => rect };
                const presentation = createPlayPresentation(area, root.querySelector('.host'), () => {}), card = root.querySelector('.PaintingCard');
                const steps = []; presentation.bindScene({ component: () => ({ element: card }), opacity() {}, showStep: (id, step) => steps.push([id, step]) });
                presentation.present(root.querySelector('section'), { field: [{ id: 'A01' }] }); presentation.begin(); presentation.sample(1); presentation.finish();
                const matrix = [...presentation.cardMatrix('A01')];
                const before = document.createElement('canvas'), after = document.createElement('canvas'); before.width = after.width = 30; before.height = after.height = 20;
                before.getContext('2d').fillRect(0, 0, 30, 20); after.getContext('2d').fillRect(0, 0, 30, 20);
                await presentation.fadeOut('A01', before, AbortSignal.abort());
                await presentation.repaint('A01', before, after, new AbortController().signal, 0);
                const update = updates.find(u => u.value === after); let disposed = 0; update?.texture.addEventListener('dispose', () => disposed++);
                const corners = presentation.canvasCorners('A01'); await presentation.fadeIn('A01', {}, 1, new AbortController().signal);
                presentation.dispose(); Object.defineProperty(THREE.Texture.prototype, 'image', descriptor);
                return { matrix: matrix.length === 16 && matrix.every(Number.isFinite), textureUpdated: Boolean(update), corners: corners.length === 4 && corners.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)),
                    steps, disposed, removed: !root.querySelector('.PersistentEaselLayer') && !root.querySelector('.PlayFixedActions') };
            });
            assert.deepEqual(result, { matrix: true, textureUpdated: true, corners: true, steps: [['A01', 1]], disposed: 1, removed: true });
        });
    }
});
