import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        const { createPaintingPreload } = await import("../../../src/game/paintingPreload.js");

        const { deferred, flushTasks } = await import("../../helpers/loadOrchestrator.js");

        function setup() {
            const calls = [];
            const manager = createPaintingPreload({ url: (id, step) => `/paintings/${id}-${step}.png`, load(id, step, { signal }) {
                const task = deferred(); calls.push({ id, step, signal, ...task });
                signal.addEventListener('abort', () => task.resolve({ status: 'aborted' }), { once: true });
                return task.promise;
            } });
            const succeed = call => call.resolve({ status: 'success', image: { id: call.id, step: call.step } });
            return { manager, calls, succeed };
        }

        await t.test('同一URLを共有し個別中断で他の利用者を壊さない', async () => {
            const { manager, calls, succeed } = setup(), controller = new AbortController();
            const first = manager.prepare('A01', 2, controller.signal), second = manager.prepare('A01', 2);
            assert.equal(calls.length, 2); controller.abort();
            assert.equal((await first).status, 'aborted');
            assert.ok(calls.every(call => !call.signal.aborted));
            calls.forEach(succeed); const result = await second;
            assert.equal(result.status, 'success'); result.release(); manager.clear();
        });

        await t.test('連続着手でも並列2・保持6、場を離れた要求をキューから除去する', async () => {
            const { manager, calls, succeed } = setup();
            manager.sync(Array.from({ length: 20 }, (_, i) => ({ id: `A${i}`, step: 1 })));
            assert.equal(calls.length, 2); assert.ok(manager.size <= 6);
            manager.sync([{ id: 'B01', step: 2 }]);
            await flushTasks();
            assert.ok(calls.slice(0, 2).every(call => call.signal.aborted));
            calls.slice(2).forEach(succeed); await flushTasks();
            assert.ok(calls.slice(2).every(call => call.id === 'B01')); assert.ok(manager.size <= 6);
            manager.clear(); assert.equal(manager.size, 0);
        });

        await t.test('500msを超えても共通処理の描画可能画像を待ち、通常どおり返す', async t => {
            t.mock.timers.enable({ apis: ['setTimeout'] });
            const { manager, calls, succeed } = setup();
            let finished = false;
            const ready = manager.prepare('A01', 2).then(result => { finished = true; return result; });
            t.mock.timers.tick(750); await Promise.resolve(); assert.equal(finished, false);
            calls.forEach(succeed); const result = await ready;
            assert.equal(result.status, 'success'); assert.equal(result.images.size, 2);
            result.release(); manager.clear();
        });

        await t.test('先読み済み画像を再利用し、代替画像も同じ契約で返す', async () => {
            const { manager, calls, succeed } = setup(); manager.sync([{ id: 'A01', step: 2 }]);
            calls.forEach(succeed); await flushTasks();
            const ready = await manager.prepare('A01', 2); assert.equal(ready.status, 'success');
            assert.equal(calls.length, 2); ready.release(); manager.clear();
            const fallback = { width: 1536, height: 1024 };
            const next = manager.prepare('B01', 2);
            calls.slice(2).forEach(call => call.resolve({ status: 'success', image: fallback }));
            const result = await next; assert.equal(result.images.get(3), fallback);
            result.release(); manager.clear();
        });

        await t.test('clearで待機解除し再開始後に旧画像を保持しない', async () => {
            const { manager, calls, succeed } = setup(); const ready = manager.prepare('A01', 2);
            manager.clear(); assert.equal((await ready).status, 'aborted');
            const next = manager.prepare('B01', 2); calls.slice(0, 2).forEach(succeed);
            calls.slice(2).forEach(succeed); const result = await next;
            assert.equal(result.status, 'success'); assert.equal(manager.size, 2); result.release(); manager.clear();
        });

        await t.test('保持上限を超える場の先読みは一巡で止まり、達成要求は先読みキューより先に取得する', async () => {
            const { manager, calls, succeed } = setup();
            const field = Array.from({ length: 8 }, (_, i) => ({ id: `A${i}`, step: 2 }));
            manager.sync(field);
            const ready = manager.prepare('B01', 2);
            calls.slice(0, 2).forEach(succeed); await flushTasks();
            assert.deepEqual(calls.slice(2, 4).map(call => call.id), ['B01', 'B01']);
            calls.slice(2, 4).forEach(succeed); await flushTasks();
            const result = await ready; result.release();
            for (let i = 0; i < 20; i++) {
                calls.filter(call => !call.signal.aborted).forEach(succeed); await flushTasks();
                assert.ok(manager.size <= 6);
            }
            assert.equal(calls.length, 18);
            manager.sync(field); await flushTasks(); assert.equal(calls.length, 18);
            manager.clear();
        });

        await t.test('利用中の成功画像を追い出さず、解放後に最も古い画像を取得し直す', async () => {
            const { manager, calls, succeed } = setup();
            const ready = manager.prepare('A01', 2); calls.forEach(succeed);
            const held = await ready;
            manager.sync(Array.from({ length: 5 }, (_, i) => ({ id: `B${i}`, step: 2 })));
            for (let i = 0; i < 10; i++) { calls.forEach(succeed); await flushTasks(); assert.ok(manager.size <= 6); }
            const shared = await manager.prepare('A01', 2); assert.equal(calls.filter(c => c.id === 'A01').length, 2);
            shared.release(); held.release(); manager.clear();
        });


    }
});
