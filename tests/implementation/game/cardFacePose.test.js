import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { applyCardFacePose } = await import("../../../src/game/cardFacePose.js");

        await t.test('反転途中だけ3D状態になり、表裏の停止角度で解除する', t => {
            installDom(t);
            const element = document.createElement('article');
            for (const [angle, flipping, back] of [
                [0, false, false], [45, true, false], [135, true, true],
                [180, false, true], [135, true, true], [45, true, false],
                [0, false, false], [-45, true, false], [-180, false, true],
                [360, false, false], [540, false, true],
            ]) {
                applyCardFacePose(element, angle);
                assert.equal(element.classList.contains('state-flipping'), flipping, `angle ${angle}`);
                assert.equal(element.dataset.sceneBack, String(back));
                assert.equal(element.style['--painting-flip'], flipping ? `${angle}deg` : undefined);
            }
        });
    },
});
