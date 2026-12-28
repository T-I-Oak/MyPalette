import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('03 編集入力とモーダル内入力を保ち、ゲーム面のブラウザー操作を抑止する', async t => {
            const { openSourcePage } = await import('../helpers/sourcePage.js'); const { page } = await openSourcePage(t, context);
            await page.evaluate(async () => {
                const { preventBrowserContextMenu, preventBrowserZoom, preventGameControlFocus } = await import('/MyPalette/src/ui/browserInteraction.js');
                const { openGameModal } = await import('/MyPalette/src/ui/gameModal.js');
                const root = document.createElement('main'); root.innerHTML = '<button id="game-action">Game action</button>'; document.body.append(root);
                const dispose = [preventBrowserContextMenu(document.body), preventBrowserZoom(document.body), preventGameControlFocus(document.body)];
                const panel = document.createElement('section'); panel.innerHTML = '<input id="modal-input" type="text">'; const close = openGameModal(panel);
                window.inputFixture = { root, panel, close, dispose };
            });
            await page.locator('#modal-input').click(); await page.keyboard.type('abc'); assert.equal(await page.locator('#modal-input').inputValue(), 'abc');
            await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'modal-input');
            const result = await page.evaluate(() => {
                const input = document.querySelector('#modal-input'), button = document.querySelector('#game-action');
                const send = (node, type) => { const e = new Event(type, { bubbles: true, cancelable: true, composed: true }); node.dispatchEvent(e); return e.defaultPrevented; };
                const blocked = send(button, 'contextmenu'), editable = send(input, 'contextmenu'), zoom = send(button, 'dblclick');
                inputFixture.close(); const restored = !inputFixture.root.inert;
                inputFixture.dispose.forEach(dispose => dispose());
                return { blocked, editable, zoom, restored, removed: !send(button, 'contextmenu') };
            });
            assert.deepEqual(result, { blocked: true, editable: false, zoom: true, restored: true, removed: true });
        });
    }
});
