import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { applyFormTextures } = await import('../../../src/devtools/formTextures.js');
        const { installDom } = await import('../../helpers/dom.js');
        await t.test('form tags receive their CSS contract without removing caller classes', t => {
            const { document } = installDom(t);
            for (const [tag, expected] of [['input', ['texture-focus', 'texture-outlined', 'texture-check']],
                ['select', ['texture-focus', 'texture-outlined']], ['fieldset', ['texture-focus', 'texture-group']],
                ['button', ['texture-focus', 'texture-toggle', 'texture-current']], ['span', ['texture-focus']]]) {
                const node = document.createElement(tag); node.className = 'caller';
                applyFormTextures(node); applyFormTextures(node);
                assert.deepEqual(node.className.split(' ').sort(), ['caller', ...expected].sort());
            }
        });
    },
});
