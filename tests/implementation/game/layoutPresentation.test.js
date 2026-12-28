import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('real layout assembly owns seven hosts and restores the info label when disposed', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { initializeAppVersion } = await import('./src/version.js'); initializeAppVersion();
                const { createLayoutScreen } = await import('./src/ui/screenLayout/createLayoutScreen.js');
                const { createLayoutPresentation } = await import('./src/game/layoutPresentation.js');
                const { loadResultGraphics } = await import('./src/dice/resultGraphics.js');
                const root = document.createElement('main'); root.className = 'LayoutScreen'; root.style.cssText = 'width:1200px;height:800px';
                const button = document.createElement('button'); root.append(button); document.body.append(root);
                const screen = createLayoutScreen(root, button), graphics = await loadResultGraphics();
                const presentation = createLayoutPresentation(screen, graphics);
                const infoLabel = screen.areas.get('info').fixedLayer.querySelector('.LayoutAreaName');
                const before = { hosts: document.querySelectorAll('.GameAreaHost').length, labelHidden: infoLabel.hidden };
                presentation.dispose(); graphics.dispose();
                return { before, hosts: document.querySelectorAll('.GameAreaHost').length, labelHidden: infoLabel.hidden };
            });
            assert.deepEqual(result, { before: { hosts: 7, labelHidden: true }, hosts: 0, labelHidden: false });
        });
    },
});
