import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/stockPresentation.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t) {
        await t.test('公開カードのactionだけを接続し、layout値・倍率を固定層へ反映して解放する', async t => {
            const { installDom } = await import('../../helpers/dom.js'); const { root, document } = installDom(t);
            const { loadOrchestrator } = await import('../../helpers/loadOrchestrator.js');
            const fixedLayer = document.createElement('div'), section = document.createElement('section'); root.append(fixedLayer, section);
            for (const grade of ['A', 'B', 'C']) { const n = document.createElement('div'); n.dataset.stockGrade = grade; n.append(document.createElement('h3')); section.append(n); }
            let activated = 0;
            const { createStockPresentation } = await loadOrchestrator(t, source, {
                './stockLayout.js': { layoutStock: (w, h) => { assert.deepEqual([w, h], [1000, 600]); return [0, 1, 2].map(i => ({ x: i * 300, y: 100, labelY: 50 })); } },
                './cardActions.js': { cardActionButton: a => { const b = document.createElement('button'); b.addEventListener('click', a.run); return b; } },
            });
            const presentation = createStockPresentation({ fixedLayer, logicalWidth: 1000, logicalHeight: 600,
                layoutFrame: { scale: 2, fixedScale: 1, rect: { height: 600 } }, bottomRightOffset: { y: 40 } }, root);
            presentation.present(section, { public: { A: 'A01', B: 'B01', C: null } }, { cardActions: id => id === 'A01' ? [{ id: 'acquire', visible: true, run: () => activated++ }] : [] });
            const controls = fixedLayer.querySelector('.StockFixedActions'); assert.equal(controls.children.length, 1);
            assert.equal(controls.style.top, '560px'); assert.equal(controls.children[0].style.left, '294px');
            await controls.querySelector('button').click(); assert.equal(activated, 1);
            assert.equal(section.parentNode, null); presentation.clear(); assert.equal(controls.children.length, 0);
            presentation.dispose(); assert.equal(controls.parentNode, null);
        });
    }
});
