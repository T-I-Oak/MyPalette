import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('search notices connect real Canvas icons, live regions, empty-only mode and disposal', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { FaceSearchNotice } = await import('./src/dice/FaceSearchNotice.js');
                const target = document.createElement('div'); document.body.append(target);
                const search = { active: true, opacity: .75, result: { condition: { color: 'red', material: 'brush' }, diceCount: 0 } };
                const notice = new FaceSearchNotice(search, { target, emptyOnly: true }); notice.render(search.result);
                const initial = { hidden: target.hidden, role: target.getAttribute('role'), live: target.getAttribute('aria-live'),
                    opacity: target.style.opacity, text: target.textContent, icons: target.querySelectorAll('canvas').length };
                notice.render({ ...search.result, diceCount: 1 }); const nonemptyHidden = target.hidden;
                notice.dispose(); return { initial, nonemptyHidden, disposed: target.hidden && !target.childElementCount };
            });
            assert.equal(result.initial.hidden, false); assert.equal(result.initial.role, 'status'); assert.equal(result.initial.live, 'polite');
            assert.equal(result.initial.opacity, '0.75'); assert.equal(result.initial.icons, 1); assert.match(result.initial.text, /ありません/);
            assert.equal(result.nonemptyHidden, true); assert.equal(result.disposed, true);
        });
    },
});
