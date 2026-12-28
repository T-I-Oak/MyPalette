import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src/goalProbability.js'],
    async always(t, context) {
        await t.test('real module Worker returns keyed probabilities and errors without stopping subsequent requests', async t => {
            const { page, url } = await context.openPage(t);
            await page.goto(url);
            const responses = await page.evaluate(async () => {
                const worker = new Worker(new URL('./src/probabilityWorker.js', location.href), { type: 'module' });
                try {
                    return await new Promise((resolve, reject) => {
                        const replies = [];
                        worker.onerror = event => reject(Error(event.message));
                        worker.onmessage = ({ data }) => { replies.push(data); if (replies.length === 3) resolve(replies); };
                        worker.postMessage({ key: 'red-1', goals: [{ color: 'red', material: null }], diceCount: 1 });
                        worker.postMessage({ key: 'invalid', goals: [{ color: 'red', material: null }], diceCount: 13 });
                        worker.postMessage({ key: 'brush-1', goals: [{ color: null, material: 'brush' }], diceCount: 1 });
                    });
                } finally { worker.terminate(); }
            });
            assert.deepEqual(responses.map(response => response.key), ['red-1', 'invalid', 'brush-1']);
            assert.ok(Math.abs(responses[0].probability - 11 / 36) < 1e-12);
            assert.equal(typeof responses[1].error, 'string');
            assert.ok(Math.abs(responses[2].probability - 5 / 9) < 1e-12);
        });
    },
});
