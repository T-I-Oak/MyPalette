import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { matchingDice, satisfiesSelection } = await import("../../../src/game/goals.js");

        const die = (id, color, material, used = false) => ({ id, faces: [{ color, material }], current: 0, used });

        await t.test('AND uses distinct unused dice; OR alternatives and exact selections', () => {
            const goals = [{ color: 'red', material: null }, { color: 'red', material: null },
                { color: null, material: 'brush', join: 'or' }];
            const dice = [die('a', 'red', 'pastel'), die('b', 'red', 'airbrush'), die('c', 'blue', 'brush')];
            assert.deepEqual(matchingDice(goals, dice), ['a', 'b']);
            assert.equal(satisfiesSelection(goals, dice, ['c']), true);
            assert.equal(satisfiesSelection(goals, dice, ['a', 'a']), false);
            assert.equal(satisfiesSelection(goals, dice, ['a', 'b', 'c']), false);
            dice[0].used = true; dice[2].faces = [{ special: 'fame1' }];
            assert.equal(matchingDice(goals, dice), null);
            assert.equal(satisfiesSelection(goals, dice, ['a', 'b']), false);
        });
    },
});
