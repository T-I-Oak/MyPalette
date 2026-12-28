import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src/probabilityWorker.js', 'src/goalProbability.js', 'src/cardDifficulty.js'],
    async always(t, context) {
        await t.test('real Worker round trips, shared requests, old N responses and goal replacements update only current outputs', async t => {
            const { page, url } = await context.openPage(t);
            await page.goto(url);
            await page.evaluate(async () => {
                const NativeWorker = window.Worker;
                window.workers = []; window.messages = []; window.requests = [];
                window.Worker = class extends NativeWorker {
                    constructor(...args) {
                        super(...args); window.workers.push(this);
                        super.onmessage = event => window.messages.push(() => this.receiver(event));
                    }
                    set onmessage(callback) { this.receiver = callback; }
                    postMessage(data) { window.requests.push(data); return super.postMessage(data); }
                };
                const { createProbabilityDisplay } = await import('./src/probabilityDisplay.js');
                window.display = createProbabilityDisplay();
                document.body.replaceChildren();
                document.body.append(display.controls(document.body));
                window.setN = n => { const input = document.querySelector('input'); input.value = String(n); input.dispatchEvent(new Event('input')); };
                setN(1);
                const goals = [{ color: 'red', material: null }];
                document.body.append(display.output(goals, 'A'), display.output(goals, 'A'));
            });
            await page.waitForFunction(() => window.messages.length === 1);
            assert.equal(await page.evaluate(() => window.requests.length), 1);
            await page.evaluate(() => setN(2));
            await page.waitForFunction(() => window.messages.length === 2);
            await page.evaluate(() => window.messages.shift()());
            assert.deepEqual(await page.locator('.Probability').allTextContents(), ['計算中', '計算中']);
            await page.evaluate(() => window.messages.shift()());
            assert.ok((await page.locator('.Probability').allTextContents()).every(text => /%$/.test(text)));
            const result = await page.evaluate(() => {
                display.refreshStep(document.body, [{ color: null, material: 'brush' }], 'A');
                setN(1);
                return window.requests.length;
            });
            await page.waitForFunction(() => window.messages.length >= 2);
            await page.evaluate(() => { while (window.messages.length) window.messages.shift()(); });
            assert.ok(result >= 3);
            const outputs = await page.locator('.Probability').allTextContents();
            assert.deepEqual(outputs, ['55.6%', '30.6%']);
            const cached = await page.evaluate(() => {
                const before = window.requests.length;
                const output = display.output([{ color: 'red', material: null }], 'A');
                return { before, after: window.requests.length, text: output.textContent };
            });
            assert.equal(cached.before, cached.after); assert.equal(cached.text, '30.6%');
            await page.evaluate(() => window.workers.forEach(worker => worker.terminate()));
        });
        await t.test('unset goals, out-of-range N and difficulty use explicit unavailable states', async t => {
            const { page, url } = await context.openPage(t);
            await page.goto(url);
            const result = await page.evaluate(async () => {
                const NativeWorker = window.Worker; window.workers = [];
                window.Worker = class extends NativeWorker { constructor(...args) { super(...args); window.workers.push(this); } };
                const { createProbabilityDisplay } = await import('./src/probabilityDisplay.js');
                const display = createProbabilityDisplay();
                document.body.replaceChildren(display.controls(document.body));
                const empty = display.output([], 'A');
                const input = document.querySelector('input'); input.value = '13'; input.dispatchEvent(new Event('input'));
                const invalid = display.output([{ color: 'red', material: null }], 'A');
                const difficulty = display.difficultyOutput([{ goals: [] }, { goals: [] }, { goals: [] }], 'A');
                window.workers.forEach(worker => worker.terminate());
                return { empty: empty.textContent, invalid: invalid.textContent, probability: invalid.dataset.probability,
                    difficulty: difficulty.querySelector('output').textContent, ariaInvalid: input.getAttribute('aria-invalid') };
            });
            assert.deepEqual(result, { empty: '—', invalid: 'N未設定', probability: 'null', difficulty: 'N未設定', ariaInvalid: 'true' });
        });
        await t.test('module Worker loading error reaches pending and future outputs', async t => {
            const { page, url } = await context.openPage(t);
            await page.route('**/probabilityWorker.js*', route => route.abort());
            await page.goto(url);
            await page.evaluate(async () => {
                const { createProbabilityDisplay } = await import('./src/probabilityDisplay.js');
                window.display = createProbabilityDisplay();
                document.body.replaceChildren(display.controls(document.body));
                const input = document.querySelector('input'); input.value = '1'; input.dispatchEvent(new Event('input'));
                document.body.append(display.output([{ color: 'red', material: null }], 'A'));
            });
            await page.waitForFunction(() => document.querySelector('.Probability').textContent === '計算失敗');
            assert.equal(await page.evaluate(() => display.output([{ color: null, material: 'brush' }], 'A').textContent), '計算失敗');
            assert.match(await page.locator('.Probability').getAttribute('title'), /ページを再読み込み/);
        });
    },
});
