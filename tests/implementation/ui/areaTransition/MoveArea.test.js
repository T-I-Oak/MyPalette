import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { MoveArea } = await import('../../../../src/ui/areaTransition/MoveArea.js');
        const { MoveObject } = await import('../../../../src/ui/areaTransition/MoveObject.js');
        await t.test('area ownership, surface coordinates and reservations agree through detach/restore/release', () => {
            const drawn = [], removed = [];
            const surface = { readViewportTransform: () => ({ x: 10, y: 20, scale: .5 }),
                renderInArea: (...args) => drawn.push(args), removeFromArea: object => removed.push(object) };
            const area = new MoveArea('source', surface, { x: 100, y: 200, scale: 2 });
            area.setSlot('slot', { x: 2, y: 4, width: 10, height: 20 });
            const object = new MoveObject('one'); assert.equal(area.place(object, 'slot'), true);
            assert.equal(object.area, area); assert.deepEqual(drawn[0][1], { x: 62, y: 124, width: 10, height: 20 });
            assert.equal(area.place(new MoveObject('two'), 'slot'), false);
            const reservation = area.reserveDeparture(object);
            assert.equal(area.remove(object), false); assert.equal(area.deleteSlot('slot'), false);
            reservation.detach(); assert.equal(object.area, null); assert.equal(area.place(object, 'slot'), false);
            reservation.restore(); reservation.release(); reservation.release();
            assert.equal(object.area, area); assert.equal(area.remove(object), true);
            assert.equal(object.area, null); assert.equal(area.deleteSlot('slot'), true);
            assert.equal(removed.length, 2);
        });
    },
});
