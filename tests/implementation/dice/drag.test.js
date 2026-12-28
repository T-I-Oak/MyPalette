import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        const THREE = await import("three");

        const { DiceGroup } = await import("../../../src/dice/DiceGroup.js");

        const { createDiceDrag, pointerOnPlane } = await import("../../../src/dice/drag.js");

        const { fieldContains } = await import("../../../src/dice/field.js");

        const camera = () => {
            const value = new THREE.OrthographicCamera(-14, 14, 7, -7, .1, 100);
            value.position.set(0, 15, 9); value.lookAt(0, 0, 0); value.updateMatrixWorld(); return value;
        };
        const canvas = { getBoundingClientRect: () => ({ left: 100, top: 50, width: 560, height: 280 }) };

        await t.test('ポインタ座標はCSS拡縮された表示寸法からワールド平面へ変換する', () => {
            const point = pointerOnPlane(380, 190, canvas, camera(), 0);
            assert(Math.abs(point.x) < 1e-8 && Math.abs(point.z) < 1e-8);
        });

        await t.test('透明なアイコン余白は本体への操作を奪わず、対象のない余白も選択しない', () => {
            const listeners = new Map(), taps = [];
            const a = { id:'a', state:'settled', body:{position:{y:0}} };
            const b = { id:'b', state:'settled', body:{position:{y:0}} };
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(2,2,2), new THREE.MeshBasicMaterial());
            const result = { hidden:false, style:{zIndex:'1'}, classList:{contains:()=>false} };
            const frame = { getScreenCTM:()=>({inverse:()=>({a:1,b:0,c:0,d:1,e:-330,f:-140})}) };
            const scene = { container:{ classList:{add(){},remove(){}}, addEventListener:(n,f)=>listeners.set(n,f),
                removeEventListener(){},setPointerCapture(){},hasPointerCapture:()=>false },
                renderer:{domElement:canvas}, camera:camera(),
                group:{items:new Map([['a',a],['b',b]]),get:id=>id==='a'?a:b},
                graphics:{contains:()=>false}, visuals:new Map([
                    ['a',{result,frame,resultKey:'a',mesh:new THREE.Mesh()}],
                    ['b',{mesh,result:{hidden:true}}]]) };
            const drag=createDiceDrag(scene,{onTap:id=>taps.push(id)});
            const tap=(x,y)=>{
                const e={clientX:x,clientY:y,button:0,pointerId:1,preventDefault(){},
                    target:{closest:()=>({dataset:{dieId:'a'}})}};
                listeners.get('pointerdown')(e);listeners.get('pointerup')(e);
            };
            try {
                tap(380,190);
                assert.deepEqual(taps,['b']);
                tap(600,80);
                assert.deepEqual(taps,['b']);
            } finally { drag.dispose(); mesh.geometry.dispose();mesh.material.dispose(); }
        });

        await t.test('空中待機と確定後はドラッグでき、全体ロール中は禁止し、範囲と出目を保つ', () => {
            const group = new DiceGroup();
            const die = group.add({ id:'a', faces:Array.from({length:6}, () => ({color:'orange',material:'brush'})) });
            const listeners = new Map(); let capture = null;
            const container = { style:{}, classList:{add(){},remove(){}},
                addEventListener:(name,fn) => listeners.set(name,fn), removeEventListener:name=>listeners.delete(name),
                setPointerCapture:id=>{capture=id;}, hasPointerCapture:id=>capture===id, releasePointerCapture:()=>{capture=null;} };
            const taps = [];
            const scene = { container, group, renderer:{domElement:canvas}, camera:camera(),
                graphics:{contains:()=>true}, visuals:new Map([['a',{
                    result:{hidden:false,style:{zIndex:'1'},classList:{contains:()=>false}},
                    frame:{getScreenCTM:()=>({inverse:()=>({a:1,b:0,c:0,d:1,e:-330,f:-140})})}, resultKey:'a'
                }]]) };
            const drag = createDiceDrag(scene,
                { onTap: id => taps.push(id) });
            const event = (x,y) => ({ clientX:x,clientY:y,pointerId:1,button:0,isPrimary:true,preventDefault(){},
                target:{closest:()=>({dataset:{dieId:'a'}})} });
            try {
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointerup')(event(382,191));
                assert.deepEqual(taps, ['a']);
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointerup')(event(380,190));
                assert.deepEqual(taps, ['a', 'a']);
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointercancel')(event(380,190));
                listeners.get('pointerup')(event(380,190));
                listeners.get('pointerdown')(event(380,190));
                listeners.get('lostpointercapture')(event(380,190));
                listeners.get('pointerup')(event(380,190));
                listeners.get('pointerdown')(event(380,190));
                scene.interactionLocked = true;
                listeners.get('pointerup')(event(380,190));
                scene.interactionLocked = false;
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointermove')(event(386,190));
                listeners.get('pointermove')(event(380,190));
                listeners.get('pointerup')(event(380,190));
                assert.deepEqual(taps, ['a', 'a']);
                const before = die.body.position.clone();
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointermove')(event(420,190));
                assert.notEqual(die.body.position.x, before.x);
                assert.equal(die.body.position.y, before.y);
                assert.equal(die.state, 'ready');
                listeners.get('pointerup')(event(420,190));
                assert.deepEqual(taps, ['a', 'a']);
                die.begin(); die.settle(2);
                const orientation = die.body.quaternion.clone();
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointermove')(event(5000,5000));
                assert(fieldContains(die.body.position,1.79));
                assert.equal(die.current,2); assert.deepEqual(die.body.quaternion, orientation);
                group.rolling = true;
                const blocked = die.body.position.clone();
                listeners.get('pointermove')(event(100,100));
                assert.deepEqual(die.body.position,blocked);
                listeners.get('pointerdown')(event(380,190));
                listeners.get('pointermove')(event(420,190));
                assert.deepEqual(die.body.position,blocked);
            } finally { drag.dispose(); group.rolling=false; group.dispose(); }
            assert.equal(listeners.size,0); assert.equal(capture,null);
        });


    }
});
