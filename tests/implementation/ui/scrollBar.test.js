import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('スクロール通知・wheel・resize・disposeをDOMと監視へ接続する', async t => {
            const { installCanvas } = await import('../../helpers/canvas.js');
            const { document, observations } = installCanvas(t);
            const { createScrollBar } = await import('../../../src/ui/scrollBar.js');
            for (const orientation of ['vertical', 'horizontal']) {
                const vertical = orientation === 'vertical', viewport = document.createElement('div'), content = document.createElement('div');
                Object.assign(viewport, vertical ? { clientHeight: 100, scrollHeight: 300 } : { clientWidth: 100, scrollWidth: 300 });
                const bar = createScrollBar(viewport, content, { orientation, trackTexture: 'track', thumbTexture: 'thumb' });
                bar.element[vertical ? 'clientHeight' : 'clientWidth'] = 100; document.body.append(bar.element);
                bar.refresh(); assert.equal(bar.element.getAttribute('aria-valuemax'), '200');
                const event = await bar.element.emit('wheel', { [vertical ? 'deltaY' : 'deltaX']: 2, deltaMode: 1 });
                assert.equal(viewport[vertical ? 'scrollTop' : 'scrollLeft'], 40); assert.equal(event.defaultPrevented, true);
                viewport[vertical ? 'scrollTop' : 'scrollLeft'] = 60; await viewport.emit('scroll');
                assert.equal(bar.element.getAttribute('aria-valuenow'), '60');
                const observer = observations.at(-1); assert.deepEqual([...observer.targets], [viewport, content, bar.element]); observer.callback();
                bar.dispose(); assert.equal(observer.targets.size, 0); assert.equal(bar.element.parentNode, null);
                await bar.element.emit('wheel', { [vertical ? 'deltaY' : 'deltaX']: 5, deltaMode: 0 });
                assert.equal(viewport[vertical ? 'scrollTop' : 'scrollLeft'], 60);
            }
        });
    },
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { scrollBarMetrics, scrollForThumb } = await import("../../../src/ui/scrollBar.js");

        await t.test('多い内容でもつまみの最小寸法を保ち、両端と途中をスクロール位置へ対応させる',()=>{
            const start=scrollBarMetrics(100,1000,100,0);
            assert.deepEqual(start,{maxScroll:900,thumbSize:32,travel:68,thumbOffset:0});
            assert.equal(scrollBarMetrics(100,1000,100,450).thumbOffset,34);
            assert.equal(scrollForThumb(68,start),900);
            assert.equal(scrollForThumb(34,start),450);
            assert.equal(scrollForThumb(-10,start),0);
            assert.equal(scrollForThumb(1000,start),900);
        });

        await t.test('内容が収まる場合と非表示の高さ0では移動量を0にする',()=>{
            assert.deepEqual(scrollBarMetrics(100,60,100,0),{maxScroll:0,thumbSize:100,travel:0,thumbOffset:0});
            const hidden=scrollBarMetrics(0,0,0,0);
            assert.deepEqual(hidden,{maxScroll:0,thumbSize:0,travel:0,thumbOffset:0});
            assert.equal(scrollForThumb(20,hidden),0);
        });
    }
});
