import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        await t.test('evaluation inputs update only their field, preserve decimals and reject blank/nonfinite values', async t => {
            const { installDom } = await import('../helpers/dom.js');
            const { loadOrchestrator } = await import('../helpers/loadOrchestrator.js');
            const { createEvaluation, evaluationRows, evaluationTimings } = await import('../../src/effectEvaluation.js');
            const { root, document } = installDom(t);
            const { mountEvaluationEditor } = await loadOrchestrator(t, new URL('../../src/evaluationEditor.js', import.meta.url), {
                './devtools/cardIcons.js': { effectTypeIcon: () => document.createElement('span') },
            });
            const settings = createEvaluation(); let changes = 0;
            mountEvaluationEditor(root, settings, () => changes++);
            const inputs = root.querySelectorAll('input');
            assert.equal(inputs.length, 3 + evaluationRows.length * evaluationTimings.length);
            const before = structuredClone(settings);
            inputs[0].value = '2.75'; await inputs[0].emit('input');
            assert.equal(settings.stepMultipliers[0], 2.75); assert.equal(changes, 1);
            assert.deepEqual(settings.playEffects, before.playEffects); assert.deepEqual(settings.achievementEffects, before.achievementEffects);
            const key = evaluationRows[0].key;
            inputs[3].value = '-1.25'; await inputs[3].emit('input');
            assert.equal(settings.playEffects[key], -1.25);
            for (const value of ['', 'Infinity', 'NaN']) {
                inputs[3].value = value; await inputs[3].emit('input');
                assert.equal(inputs[3].getAttribute('aria-invalid'), 'true'); assert.equal(settings.playEffects[key], null);
            }
            inputs[3].value = '0'; await inputs[3].emit('input');
            assert.equal(inputs[3].getAttribute('aria-invalid'), 'false'); assert.equal(settings.playEffects[key], 0);
            assert.equal(settings.achievementEffects[key], before.achievementEffects[key]);
        });
    },
});
