import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { MoveObject } = await import('../../../../src/ui/areaTransition/MoveObject.js');
        await t.test('object identity is stable while ownership changes independently', () => {
            const element = {}, area = {}, object = new MoveObject('card-A', element);
            assert.equal(object.id, 'card-A'); assert.equal(object.element, element);
            assert.equal(object.area, null); assert.equal(object.interactive, true);
            object.setArea(area); assert.equal(object.area, area);
            object.setArea(null); assert.equal(object.area, null); assert.equal(object.id, 'card-A');
        });
    },
});
