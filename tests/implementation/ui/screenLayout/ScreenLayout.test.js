import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        // 他ソース・実行環境・協調先とのインタフェース。
        const { ScreenLayout, fitArea, calculateFixedScale, areaDefinitions } = await import("../../../../src/ui/screenLayout/ScreenLayout.js");

        await t.test('算出した共通倍率を両端オフセットへ一度適用してから描画倍率を計算する', () => {
            const rect = { x: 100, y: 200, width: 610, height: 225 };
            const standard = { width: 600, height: 200, fixedSize: { width: 1220, height: 450 },
                topLeftOffset: { x: 10, y: 20 }, bottomRightOffset: { x: 10, y: 30 } };
            const fixedScale = calculateFixedScale({ area: { rect } }, { area: standard });
            const frame = fitArea(rect, standard, true, fixedScale);
            assert.deepEqual(frame.rect, rect);
            assert.deepEqual(frame.drawRect, { x: 105, y: 210, width: 600, height: 200 });
            assert.equal(frame.scale, 1);
            assert.equal(frame.fixedScale, .5);
            assert.equal(frame.logicalWidth, 600);
            assert.equal(frame.logicalHeight, 200);
        });

        await t.test('実際の割当矩形の制約を全エリアへ一度適用し低い画面でも内容を残す', () => {
            const layout = new ScreenLayout();
            for (const [width, height] of [[1200, 800], [390, 844], [844, 390], [540, 540], [539, 540],
                [1200, 40], [1, 1], [135, 180], [2400, 1400]]) {
                const frame = layout.calculate(width, height);
                assert.equal(frame.height, height);
                const expected = calculateFixedScale(frame.areas, areaDefinitions);
                assert.ok(expected > 0 && expected <= 1 && Number.isFinite(expected));
                for (const [id, area] of Object.entries(frame.areas)) {
                    assert.equal(area.fixedScale, expected);
                    assert.equal(area.drawable, true, id);
                    assert.ok(area.drawRect.width > 0 && area.drawRect.height > 0, id);
                    assert.ok(area.rect.width / expected >= areaDefinitions[id].fixedSize.width - 1e-9, id);
                    assert.ok(area.rect.height / expected >= areaDefinitions[id].fixedSize.height - 1e-9, id);
                }
                const open = layout.calculate(width, height, 1);
                for (const id of Object.keys(frame.areas)) assert.equal(open.areas[id].fixedScale, expected);
            }
        });


},
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { ScreenLayout, fitArea, calculateFixedScale, areaDefinitions } = await import("../../../../src/ui/screenLayout/ScreenLayout.js");

        await t.test('オフセットが領域を使い切っても停止せず、領域が戻れば描画を再開できる', () => {
            const standard = { width: 600, height: 200, topLeftOffset: { x: 0, y: 20 } };
            for (const height of [10, 20]) {
                const frame = fitArea({ x: 0, y: 0, width: 100, height }, standard);
                assert.equal(frame.drawable, false);
                assert.equal(frame.drawRect.height, 0);
                assert.equal(frame.logicalHeight, 0);
                assert.ok(Number.isFinite(frame.scale) && frame.scale > 0);
                assert.equal(frame.visible, true);
            }
            assert.equal(fitArea({ x: 0, y: 0, width: 100, height: 100 }, standard).drawable, true);
        });

        await t.test('正方形を境界としてA/Bを切り替え、指定比率で分割する', () => {
            const layout = new ScreenLayout();
            const a = layout.calculate(1200, 600);
            assert.equal(a.mode, 'A');
            assert.deepEqual(a.areas.play.rect, { x: 0, y: 100, width: 600, height: 300 });
            assert.deepEqual(a.areas.deck.rect, { x: 900, y: 200, width: 300, height: 200 });
            assert.equal(layout.calculate(600, 600).mode, 'A');
            const b = layout.calculate(400, 800);
            assert.equal(b.mode, 'B');
            assert.deepEqual(b.areas.hand.rect, { x: 0, y: 600, width: 400, height: 200 });
            assert.equal(Object.keys(b.areas).length, 7);
        });

        await t.test('標準寸法を下回らない論理寸法と等方倍率を返す', () => {
            for (const [width, height, scale, logicalWidth, logicalHeight] of [
                [200, 100, 0.5, 400, 200], [100, 200, 0.25, 400, 800], [800, 200, 1, 800, 200],
            ]) {
                const area = fitArea({ x: 4, y: 8, width, height }, { width: 400, height: 200 });
                assert.equal(area.scale, scale);
                assert.equal(area.logicalWidth, logicalWidth);
                assert.equal(area.logicalHeight, logicalHeight);
            }
        });

        await t.test('パネルの途中位置も計算しメイン4エリアを固定する', () => {
            const layout = new ScreenLayout();
            const closed = layout.calculate(400, 800, 0);
            const half = layout.calculate(400, 800, 0.5);
            const open = layout.calculate(400, 800, 1);
            for (const id of ['info', 'play', 'palette', 'hand']) {
                assert.deepEqual(closed.areas[id], open.areas[id]);
            }
            assert.equal(closed.areas.stock.rect.x, 400);
            assert.equal(closed.areas.stock.rect.y, closed.areas.play.rect.y);
            assert.equal(open.areas.stock.rect.y, open.areas.play.rect.y);
            assert.equal(closed.areas.stock.visible, false);
            assert.equal(half.areas.stock.visible, true);
            assert.equal(half.areas.stock.rect.x, (400 + open.areas.stock.rect.x) / 2);
        });

        await t.test('固定倍率は割当寸法と必要寸法だけから決まり位置や表示可否を参照しない', () => {
            const definitions = { first: { fixedSize: { width: 200, height: 100 } }, second: { fixedSize: { width: 80, height: 160 } } };
            const allocations = { first: { rect: { x: 0, y: 0, width: 100, height: 100 }, visible: true },
                second: { rect: { x: 100, y: 0, width: 160, height: 64 }, visible: false } };
            assert.equal(calculateFixedScale(allocations, definitions), .4);
            allocations.second.rect.x = -1000; allocations.second.rect.y = 500; allocations.second.visible = true;
            assert.equal(calculateFixedScale(allocations, definitions), .4);
            allocations.second.rect.height = 160;
            assert.equal(calculateFixedScale(allocations, definitions), .5);
            allocations.first.rect.width = 400;
            assert.equal(calculateFixedScale(allocations, definitions), 1);
        });

        await t.test('任意の割当比率で幅・高さ両方の制約を使用し上限1を守る', () => {
            const definitions = { area: { fixedSize: { width: 300, height: 120 } } };
            for (const [width, height, expected] of [[150, 240, .5], [600, 30, .25], [30, 6, .05], [900, 400, 1]]) {
                assert.equal(calculateFixedScale({ area: { rect: { width, height } } }, definitions), expected);
            }
        });

        await t.test('拡縮内容の標準寸法と一時的な表示内容は固定倍率を変えない', () => {
            const definitions = structuredClone(areaDefinitions);
            const layout = new ScreenLayout(definitions);
            const before = layout.calculate(390, 844).areas.play.fixedScale;
            definitions.play.width *= 20; definitions.palette.height *= 3;
            assert.equal(layout.calculate(390, 844).areas.play.fixedScale, before);
        });
    }
});
