import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { defineSourceTests } from "../../../helpers/sourceTests.js";

export default defineSourceTests(import.meta.url, { async always(t) {
await t.test('CardStub records call arguments and clears its old faces on a back render', async t => {
            const { installDom } = await import("../../../helpers/dom.js"); const { document } = installDom(t);
            const { CardStub } = await import("../../../helpers/cardStub.js");
            const element = document.createElement('article'), card = new CardStub('A01', element), definition = {}, select = () => {};
            card.setFace(definition, 1, 2, select); assert.equal(card.element, element);
            assert.deepEqual(card.faces, [{ definition, current: 1, selected: 2, onSelect: select }]);
            card.render({ visible: true }); assert.deepEqual(card.lastRender, { visible: true });
            card.setBack(); assert.equal(card.element.children.length, 0);
        });
} });
