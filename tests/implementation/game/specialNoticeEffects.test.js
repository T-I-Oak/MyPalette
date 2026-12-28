import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/game/specialNoticeEffects.js", import.meta.url);

export default defineSourceTests(import.meta.url, {

    async changed(t) {
        const { specialNoticeEffects } = await import(source.href);
        await t.test('同じ条件だけを合算し、符号・所持期間・補色の違いと元配列を保つ', () => {
            const effects = [{ type: 'changeFame', amount: 1 }, { amount: 2, type: 'changeFame' }, { type: 'changeFame', amount: -1 },
                { type: 'gainColorDice', colors: 'red_green', lifetime: 'temporary', count: 1 },
                { type: 'gainColorDice', colors: 'red_green', lifetime: 'temporary', count: 2 },
                { type: 'gainColorDice', colors: 'red_green', lifetime: 'permanent', count: 1 }];
            const before = structuredClone(effects), grouped = specialNoticeEffects(effects);
            assert.deepEqual(grouped, [{ type: 'changeFame', amount: 3 }, { type: 'changeFame', amount: -1 },
                { type: 'gainColorDice', colors: 'red_green', lifetime: 'temporary', count: 3 },
                { type: 'gainColorDice', colors: 'red_green', lifetime: 'permanent', count: 1 }]);
            assert.deepEqual(effects, before); assert.deepEqual(specialNoticeEffects([]), []);
        });
    }
});
