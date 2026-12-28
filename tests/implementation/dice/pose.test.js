import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { advanceReadyPose } = await import('../../../src/dice/pose.js');
        await t.test('return delay precedes smooth lift, high dice never sink and completion clears the motion', () => {
            const quaternion = { mult() {}, normalize() {} };
            const die = { body: { position: { y: 1 }, quaternion }, readyMotion: { height: 1, elapsed: 0 } };
            advanceReadyPose(die, .3); assert.equal(die.body.position.y, 1);
            advanceReadyPose(die, .25); assert.ok(Math.abs(die.body.position.y - 2.75) < 1e-12);
            advanceReadyPose(die, .25); assert.equal(die.body.position.y, 4.5); assert.equal(die.readyMotion, null);
            die.readyMotion = { height: 7, elapsed: 0 }; advanceReadyPose(die, 1);
            assert.equal(die.body.position.y, 7); assert.equal(die.readyMotion, null);
        });
    },
    async always(t) {
        const { advanceReadyPose } = await import('../../../src/dice/pose.js');
        const { Body } = await import('cannon-es');
        await t.test('ready pose updates a real Cannon quaternion and invalidates its world bounds', () => {
            const body = new Body({ mass: 1 }); body.aabbNeedsUpdate = false;
            advanceReadyPose({ body }, .1);
            const q = body.quaternion;
            assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-12);
            assert.notEqual(q.x, 0); assert.equal(body.aabbNeedsUpdate, true);
        });
    },
});
