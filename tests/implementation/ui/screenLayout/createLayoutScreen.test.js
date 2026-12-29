import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

const source = new URL("../../../../src/ui/screenLayout/createLayoutScreen.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/backgrounds'],

    async always(t, context) {
        await t.test('専用領域・固定層を生成し、A/B切替と開閉を接続する', async t => {
            const { evaluateSource } = await import('../../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { createLayoutScreen } = await import('/MyPalette/src/ui/screenLayout/createLayoutScreen.js');
                const viewport = document.createElement('main'), button = document.createElement('button'); viewport.style.cssText = 'width:1000px;height:700px'; document.body.append(viewport);
                const screen = createLayoutScreen(viewport, button), modes = [screen.panelState.mode];
                let notifications = 0; const unsubscribe = screen.subscribe(() => notifications++);
                viewport.style.cssText = 'width:390px;height:844px'; screen.render(); modes.push(screen.panelState.mode);
                screen.openPanel(); const open = screen.panelState; screen.closePanel(); const close = screen.panelState;
                unsubscribe(); const before = notifications; screen.render();
                return { modes, open: open.open && open.progress === 1, closed: !close.open && close.progress === 0,
                    areas: screen.areas.size, layers: viewport.querySelectorAll('.LayoutComponentLayer').length,
                    frames: [...screen.areas.values()].every(a => a.layoutFrame.scale > 0), detached: before === notifications };
            }, { reducedMotion: 'reduce' });
            assert.deepEqual(result, { modes: ['A', 'B'], open: true, closed: true, areas: 7, layers: 5, frames: true, detached: true });
        });
    }
});
