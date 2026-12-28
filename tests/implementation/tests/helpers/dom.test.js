import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { defineSourceTests } from "../../../helpers/sourceTests.js";

export default defineSourceTests(import.meta.url, { async always(t) {
await t.test('DOM helper preserves parent order, event disposal and existing globals', async t => {
            const { installDom } = await import("../../../helpers/dom.js");
            const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
            const callbacks = [], owner = { after: callback => callbacks.push(callback) };
            const { document, root } = installDom(owner);
            const first = document.createElement('button'), second = document.createElement('button');
            first.dataset.id = 'first'; second.dataset.id = 'second'; root.append(first, second); root.append(first);
            assert.deepEqual(root.children, [second, first]);
            let calls = 0; const controller = new AbortController();
            first.addEventListener('click', () => calls++, { signal: controller.signal });
            await first.click(); controller.abort(); await first.click(); assert.equal(calls, 1);
            for (const cleanup of callbacks) cleanup();
            assert.deepEqual(Object.getOwnPropertyDescriptor(globalThis, 'document'), previous);
        });
} });
