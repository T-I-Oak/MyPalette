import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const THREE = await import("three");

        const { Vec3 } = await import("cannon-es");

        const { DiceGroup } = await import("../../../src/dice/DiceGroup.js");

        const { dragPosition } = await import("../../../src/dice/dragPosition.js");

        const camera = () => {
            const value = new THREE.OrthographicCamera(-14, 14, 7, -7, .1, 100);
            value.position.set(0, 15, 9); value.lookAt(0, 0, 0); value.updateMatrixWorld(); return value;
        };
        const canvas = { getBoundingClientRect: () => ({ left: 100, top: 50, width: 560, height: 280 }) };

        await t.test('移動先での本体の重なりを防ぎ、途中のすり抜けと接触は許可する', () => {
            const group = new DiceGroup();
            const faces=Array.from({length:6},()=>({color:'orange',material:'brush'}));
            const a=group.add({id:'a',faces,position:{x:-5,y:2.5,z:0}});
            const b=group.add({id:'b',faces,position:{x:0,y:2.5,z:0}});
            try {
                assert.deepEqual(dragPosition(group,a,{x:0,y:2.5,z:0}),{...a.body.position});
                const beyond=dragPosition(group,a,{x:3,y:2.5,z:0});
                assert.equal(beyond.x,3);
                const touching=dragPosition(group,a,{x:-2,y:2.5,z:0});
                assert.equal(touching.x,-2);
                b.body.quaternion.setFromAxisAngle(new Vec3(0,1,0),Math.PI/4);
                assert.deepEqual(dragPosition(group,a,{x:-2.1,y:2.5,z:0}),{...a.body.position});
            } finally { group.dispose(); }
        });
    },
});
