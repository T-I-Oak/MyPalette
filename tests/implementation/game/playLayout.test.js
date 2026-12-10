// Extreme dimensions below exercise coordinate arithmetic only, not supported-device display.
import test from 'node:test';
import assert from 'node:assert/strict';
import { playMetrics, playOffsets, playFixedSize, playActionBottomInset, playStandardSize, layoutPlay, paintingFacing } from '../../../src/game/playLayout.js';
import { ScreenLayout, fitArea } from '../../../src/ui/screenLayout/ScreenLayout.js';

test('A/Bとリサイズで描画下端を拡張し、固定倍率と操作位置を維持する', () => {
    assert.deepEqual(playFixedSize, { width: 242, height: 112 });
    const layout = new ScreenLayout();
    for (const [width, height] of [[1200, 800], [800, 1200], [390, 844], [844, 390], [599, 600], [600, 600], [1200, 180]]) {
        const { rect, fixedScale } = layout.calculate(width, height).areas.play;
        for (const count of [0, 1, 2, 3, 8]) {
            const standard = playStandardSize(count);
            const current = fitArea(rect, { ...standard, ...playOffsets }, true, fixedScale);
            const previous = fitArea(rect, { ...standard, bottomRightOffset: { x: 0, y: 40 } }, true, fixedScale);
            assert.deepEqual(current.drawRect, rect);
            assert.ok(Math.abs(current.drawRect.height - previous.drawRect.height - 40 * fixedScale) < 1e-9);
            assert.equal(current.fixedScale, previous.fixedScale);
            const buttonTop = rect.y + (rect.height / fixedScale - playActionBottomInset) * fixedScale;
            const previousTop = rect.y + (rect.height / fixedScale - 40) * fixedScale;
            assert.equal(buttonTop, previousTop);
            assert.ok(Math.abs(rect.y + rect.height - (buttonTop + 36 * fixedScale) - 4 * fixedScale) < 1e-9);
            for (const slot of layoutPlay(count, current.logicalWidth, current.logicalHeight)) {
                assert.ok(slot.x >= -1e-9 && slot.y >= -1e-9);
                assert.ok(slot.x + playMetrics.width <= current.logicalWidth + 1e-9);
                assert.ok(slot.y + playMetrics.height <= current.logicalHeight + 1e-9);
            }
        }
    }
});

test('作品1組の寸法をN個並べて標準描画寸法にする', () => {
    for (const count of [1, 2, 3, 8]) {
        assert.deepEqual(playStandardSize(count), { width: playMetrics.width * count, height: playMetrics.height });
        assert.deepEqual(layoutPlay(count).map(slot => slot.x), Array.from({ length: count }, (_, i) => i * playMetrics.width));
    }
    assert.deepEqual(layoutPlay(0), []);
    assert.ok(playStandardSize(0).width > 0);
});

test('枚数が増えたら領域全体の同じ倍率で収め、各組の縦横比を維持する', () => {
    let previous = Infinity;
    for (const count of [1, 2, 3, 8]) {
        const frame = fitArea({ x: 0, y: 0, width: 600, height: 300 }, playStandardSize(count));
        assert.ok(frame.scale <= previous); previous = frame.scale;
        assert.ok(playMetrics.width * count * frame.scale <= 600 + 1e-9);
        assert.ok(playMetrics.height * frame.scale <= 300 + 1e-9);
    }
});

test('余った論理領域の中央へ作品群を配置する', () => {
    const slots = layoutPlay(2, 1200, 900);
    assert.equal(slots[0].x, (1200 - playMetrics.width * 2) / 2);
    assert.equal(slots[0].y, (900 - playMetrics.height) / 2);
    assert.equal((slots[0].x + slots[1].x + playMetrics.width) / 2, 600);
});

test('向きはエリア内の中央と各作品の位置から幾何的に求める', () => {
    assert.equal(paintingFacing(600, 1200), 0);
    const left = paintingFacing(200, 1200), right = paintingFacing(1000, 1200);
    assert.ok(left > 0); assert.equal(left, -right);
    assert.ok(Math.abs(Math.tan(left) * 2000 - 400) < 1e-9);
    assert.ok(paintingFacing(400, 1200) < left);
    assert.equal(paintingFacing(300, 1000), paintingFacing(200, 800));
});
