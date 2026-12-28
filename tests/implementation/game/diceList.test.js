import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/diceList.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('一覧の選択通知・未確定面・獲得要求を接続し、resetとdisposeで解除する', async t => {
            const { evaluateSource } = await import('../../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                const { initializeAppVersion } = await import('/MyPalette/src/version.js'); initializeAppVersion();
                const { createDiceList } = await import('/MyPalette/src/game/diceList.js');
                const host = document.createElement('main'); document.body.append(host); const selected = [], acquired = [];
                const list = createDiceList(host, id => selected.push(id));
                const die = { id: 'D1', lifetime: 'permanent', used: false, current: 0, faces: Array.from({ length: 6 }, () => ({ color: 'red', material: 'brush' })) };
                list.update([die], [], 1); list.open(); host.querySelector('.DiceListVisual').click(); list.select(['D1']);
                const pressed = host.querySelector('.DiceListVisual').getAttribute('aria-pressed');
                list.update([{ ...die, current: null }], [], 1); const unresolved = host.querySelectorAll('.DiceListUnresolved').length;
                const request = { kind: 'candidates', acquisition: {}, acquisitionIndex: 1, acquisitionCount: 1, options: [{ id: '0', faces: die.faces, lifetime: 'temporary', current: null }] };
                list.update([die], [], 1, request, (r, id) => acquired.push([r === request, id]), true); host.querySelector('.DiceListAcquire').click();
                list.reset(); const hidden = host.querySelector('.DiceList').hidden; list.dispose();
                return { selected, pressed, unresolved, acquired, hidden, disposed: !host.querySelector('.DiceList') };
            });
            assert.deepEqual(result, { selected: ['D1'], pressed: 'true', unresolved: 1, acquired: [[true, '0']], hidden: true, disposed: true });
        });
    }
});
