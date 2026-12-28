import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async changed(t) {

const { handStandardSize, handMetrics, layoutHand, handButtonCenter, handActionPosition } = await import("../../../src/game/handLayout.js");

await t.test('操作位置は論理座標と移動中のmatrixを固定倍率へ一度だけ変換する', () => {
    assert.equal(handButtonCenter({ x: 100 }, 2, 1, 10), 504);
    const frame = { logicalWidth: 600, logicalHeight: 500, drawRect: { x: 10, y: 20 }, rect: { x: 10, y: 20, width: 600, height: 500 }, scale: 2, fixedScale: 1.5 };
    const slot = layoutHand(600, 500, 1)[0], matrix = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0, 10 + slot.x * 2, 20 + slot.y * 2, 0, 1];
    const original = handActionPosition(matrix, frame, 40);
    assert.ok(Math.abs(original.y - (520 / 1.5 - 40)) < 1e-9);
    const moving = [...matrix]; moving[12] += 30; moving[13] -= 60;
    const translated = handActionPosition(moving, frame, 40);
    assert.ok(Math.abs(translated.x - original.x - 20) < 1e-9); assert.ok(Math.abs(translated.y - original.y + 40) < 1e-9);
});

await t.test('標準寸法で4枚が回転分の余裕を保って左から並ぶ', () => {
            const slots = layoutHand(handStandardSize.width, handStandardSize.height, 4);
            assert.equal(slots.length, 4);
            assert.ok(slots[0].x > handMetrics.padding);
            for (let i = 1; i < slots.length; i++) {
                assert.ok(slots[i].x - slots[i - 1].x >= handMetrics.envelopeWidth);
            }
            const right = slots[3].x + handMetrics.cardWidth + (handMetrics.envelopeWidth - handMetrics.cardWidth) / 2;
            assert.ok(right <= handStandardSize.width - handMetrics.padding);
        });

await t.test('枚数と重なりの有無によらず手札全体を中央に寄せる', () => {
            for (const n of [1, 2, 3, 4, 5, 12]) {
                const cards = layoutHand(handStandardSize.width, handStandardSize.height, n);
                const center = (cards[0].x + cards.at(-1).x + handMetrics.cardWidth) / 2;
                assert.ok(Math.abs(center - handStandardSize.width / 2) < 1e-9);
            }
            const five = layoutHand(handStandardSize.width * 2, handStandardSize.height, 5);
            assert.ok(five[1].x - five[0].x >= handMetrics.envelopeWidth);
            assert.deepEqual(layoutHand(handStandardSize.width, handStandardSize.height, 0), []);
        });

await t.test('幅が足りない場合だけ均等に重ね、両端を描画範囲内に収める', () => {
            const cards = layoutHand(handStandardSize.width, handStandardSize.height, 12);
            const interval = cards[1].x - cards[0].x;
            assert.ok(interval < handMetrics.cardWidth);
            for (let i = 2; i < cards.length; i++) assert.ok(Math.abs(cards[i].x - cards[i - 1].x - interval) < 1e-9);
            assert.ok(cards.at(-1).x + handMetrics.cardWidth < handStandardSize.width);
        });
    }
});
