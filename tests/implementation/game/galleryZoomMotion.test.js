import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomTransform, animateGalleryZoom } from '../../../src/game/galleryZoomMotion.js';

test('展示位置と寸法を拡大枠からの移動・倍率へ変換する', () => {
    assert.equal(zoomTransform({ x: 20, y: 40, width: 200, height: 140 },
        { x: 100, y: 80, width: 800, height: 560 }), 'translate(-80px, -40px) scale(0.25, 0.25)');
});

test('拡大と縮小の向き、完了時の解除、中断後の完了抑止', () => {
    const calls = [], animations = [];
    const frame = { getBoundingClientRect: () => ({ x: 100, y: 80, width: 800, height: 560 }),
        animate(keys, options) {
            const animation = { cancel() { this.cancelled = true; }, finish() { this.onfinish?.(); } };
            calls.push({ keys, options }); animations.push(animation); return animation;
        } };
    const source = { getBoundingClientRect: () => ({ x: 20, y: 40, width: 200, height: 140 }) };
    let completed = 0;
    const opening = animateGalleryZoom(frame, source, { reduced: false, onFinish: () => completed++ });
    assert.match(calls[0].keys[0].transform, /scale\(0.25/);
    assert.equal(calls[0].keys[1].transform, 'none');
    opening.finish(); assert.equal(completed, 1); assert.equal(animations[0].cancelled, true);
    const closing = animateGalleryZoom(frame, source, { closing: true, reduced: false, onFinish: () => completed++ });
    assert.equal(calls[1].keys[0].transform, 'none');
    assert.match(calls[1].keys[1].transform, /scale\(0.25/);
    closing.cancel(); animations[1].finish(); assert.equal(completed, 1);
});

test('動きを減らす設定ではアニメーションを作らず完了する', () => {
    let completed = false;
    animateGalleryZoom({}, {}, { reduced: true, onFinish: () => { completed = true; } });
    assert.equal(completed, true);
});
