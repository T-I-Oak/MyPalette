import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { containsResultPixel, pickResult, resultContainsPoint } = await import("../../../src/dice/resultHitTesting.js");

        await t.test('透明画素と矩形の余白を除外し、縦長・横長画像のcontainと半透明画素に対応する',()=>{
            for(const [width,height] of [[2,4],[4,2]]) {
                const pixels={width,height,data:new Uint8ClampedArray(width*height*4)};
                pixels.data[(1*width+1)*4+3]=1;
                const size=Math.max(width,height);
                const x=(1.5+(size-width)/2)/size, y=(1.5+(size-height)/2)/size;
                assert.equal(containsResultPixel(pixels,x,y),true);
                for(const [u,v] of [[0,0],[1,1],[-.1,.5],[.5,1.1],[.3,.3]])
                    assert.equal(containsResultPixel(pixels,u,v),false);
            }
        });

        const graphic = { contains:(_key,x,y)=>x>=.4 && x<.6 && y>=.2 && y<.8 };

        function visual(z, order, {hidden=false,special=false}={}) {
            return {result:{hidden,style:{zIndex:String(z)},classList:{contains:()=>special},
                compareDocumentPosition:other=>order<other.order?4:2,order},resultKey:'face',
                frame:{getScreenCTM:()=>({inverse:()=>({a:.5,b:0,c:0,d:.5,e:-50,f:-25})})},
                framePath:{isPointInFill:({x,y})=>x===50 && y===5,isPointInStroke:({x,y})=>x===51 && y===5}};
        }

        await t.test('表示順で重なるアイコンを解決し、Map順とイベント対象に依存しない',()=>{
            const a=visual(1,0), b=visual(2,1);
            for(const entries of [[['a',a],['b',b]],[['b',b],['a',a]]]) {
                assert.equal(pickResult(new Map(entries),graphic,200,150),'b');
                assert.equal(pickResult(new Map(entries),graphic,110,60),null);
            }
            b.result.hidden=true;
            assert.equal(pickResult(new Map([['b',b],['a',a]]),graphic,200,150),'a');
            b.result.hidden=false;b.result.style.zIndex='1';
            assert.equal(pickResult(new Map([['b',b],['a',a]]),graphic,200,150),'b');
        });

        await t.test('SVGの逆行列でCSS拡縮と浮遊回転・移動後の画素を判定する',()=>{
            const v=visual(1,0);
            // x_screen=300-2*y_local, y_screen=80+2*x_local.
            v.frame.getScreenCTM=()=>({inverse:()=>({a:0,b:-.5,c:.5,d:0,e:-40,f:150})});
            assert.equal(resultContainsPoint(v,graphic,200,180),true);
            assert.equal(resultContainsPoint(v,graphic,200,100),false);
        });

        await t.test('特殊面は星形の塗り・線と中央画像を含み、星形外の透明な矩形余白を除外する',()=>{
            const v=visual(1,0,{special:true});
            assert.equal(resultContainsPoint(v,graphic,200,60),true);
            assert.equal(resultContainsPoint(v,graphic,202,60),true);
            assert.equal(resultContainsPoint(v,graphic,200,150),true);
            assert.equal(resultContainsPoint(v,graphic,110,60),false);
        });
    }
});
