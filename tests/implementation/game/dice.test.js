import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { initialFaces, normalCandidates } = await import("../../../src/game/dice.js");

        const die = (id, color, material, used = false) => ({ id, faces: [{ color, material }], current: 0, used });

        await t.test('initial dice cover all pairs, each with six colors and two of each material', () => {
            const faces = initialFaces(() => .37);
            assert.equal(new Set(faces.flat().map(f => `${f.color}/${f.material}`)).size, 18);
            for (const die of faces) {
                assert.equal(new Set(die.map(f => f.color)).size, 6);
                for (const material of ['brush', 'pastel', 'airbrush']) assert.equal(die.filter(f => f.material === material).length, 2);
            }
            const candidates = normalCandidates(() => .71);
            assert.deepEqual(candidates.map(f => f.length), [6, 6, 6]);
            assert.equal(new Set(candidates.flat().map(f => `${f.color}/${f.material}`)).size, 18);
        });
    },
});
