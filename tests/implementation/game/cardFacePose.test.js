import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from '../../helpers/dom.js';
import { applyCardFacePose } from '../../../src/game/cardFacePose.js';

test('反転途中だけ3D状態になり、表裏の停止角度で解除する', t => {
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
