import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { emptyRecords, recordResult, recordResultDetails, rankedResults, achievementRates, formatRate } = await import("../../../src/game/personalRecords.js");

        const result = (cards, fame = 1, day = 1, shipped = 0) => ({ fame, day, maxCredit: fame + 3, shipped: Array(shipped).fill({}),
            journal: { requests: cards.map(([id, step]) => ({ card: { id, step } })), progress: [], declines: [], credit: null } });

        await t.test('再入手・後退・再達成は最高ステップ一つだけを加算し、代表作品を今回加算後に選ぶ', () => {
            const input = result([['A01', 0], ['A01', 1], ['B01', 2], ['C01', 0], ['A02', 0]]);
            input.journal.progress = [{ fromStep: 1, card: { id: 'A01', step: 3 } }, { fromStep: 2, card: { id: 'B01', step: 1 } }];
            const next = recordResult(emptyRecords(), input, 100);
            assert.equal(next.totalGames, 1);
            assert.deepEqual(next.counts.A01, [0, 0, 0, 1]);
            assert.deepEqual(next.counts.B01, [0, 0, 1, 0]);
            assert.deepEqual(next.results[0].paintings, [{ id: 'A01', step: 3 }, { id: 'B01', step: 2 }, { id: 'C01', step: 0 }]);
            assert.deepEqual(next.cards, { A01: 3, B01: 2, C01: 0, A02: 0 });
        });

        await t.test('同ステップの代表作品は未丸め累積到達率とIDで選び、過去の選定を固定する', () => {
            const previous = emptyRecords(); previous.totalGames = 2000;
            previous.counts = { A01: [0, 0, 0, 1000], B01: [0, 0, 0, 1001], C01: [0, 0, 0, 1000] };
            const next = recordResult(previous, result([['A01', 3], ['B01', 3], ['C01', 3]]), 100);
            assert.deepEqual(next.results[0].paintings.map(p => p.id), ['C01', 'A01', 'B01']);
            const fixed = structuredClone(next.results[0]);
            const again = recordResult(next, result([['B01', 3]]), 101);
            assert.deepEqual(again.results.find(r => r.order === 2001), fixed);
            assert.equal(previous.totalGames, 2000);
        });

        await t.test('同グレードでステップと累積到達数が同点の代表作品はID降順に選ぶ', () => {
            const previous = emptyRecords(); previous.totalGames = 5;
            previous.counts = { A01: [0, 0, 0, 5], A02: [0, 0, 0, 5], A03: [0, 0, 0, 5], A15: [0, 0, 0, 5] };
            const next = recordResult(previous, result([['A01', 3], ['A02', 3], ['A03', 3], ['A15', 3]]), 100);
            assert.deepEqual(next.results[0].paintings.map(p => p.id), ['A15', 'A03', 'A02']);
        });

        await t.test('4観点の上位の和集合のみ保存し、圏外でも累計を保持する', () => {
            let records = emptyRecords();
            for (let i = 0; i < 45; i++) records = recordResult(records, result([['A01', 0]], i, 45 - i, i % 15), i);
            assert.ok(records.results.length <= 40);
            for (const metric of ['fame', 'day', 'shipped', 'maxCredit']) assert.equal(rankedResults(records, metric).length, 10);
            assert.equal(new Set(records.results.map(r => r.order)).size, records.results.length);
            records = recordResult(records, result([['A01', 0]], -1, 0, 0), 99);
            assert.equal(records.results.some(r => r.order === 46), false);
            assert.equal(records.totalGames, 46);
            assert.deepEqual(records.counts.A01, [46, 0, 0, 0]);
        });

        await t.test('同値は終了日時、さらに記録順で新しい結果を先にする', () => {
            let records = recordResult(emptyRecords(), result([]), 100);
            records = recordResult(records, result([]), 101);
            records = recordResult(records, result([]), 101);
            for (const metric of ['fame', 'day', 'shipped', 'maxCredit'])
                assert.deepEqual(rankedResults(records, metric).map(r => r.order), [3, 2, 1]);
            assert.deepEqual(rankedResults(emptyRecords(), 'fame'), []);
        });

        await t.test('依頼獲得率・出荷率・完成率の分子と分母・小数第一位', () => {
            const records = emptyRecords(); records.totalGames = 18; records.counts.A01 = [3, 2, 1, 1];
            assert.deepEqual(achievementRates(records, 'A01'), [[7, 18], [1, 18], [1, 7]]);
            assert.deepEqual(achievementRates(records, 'A01').map(([n, d]) => formatRate(n, d)),
                ['38.9% (7/18)', '5.6% (1/18)', '14.3% (1/7)']);
        });

        await t.test('a result outside all rankings still returns its fixed representatives without duplicating counts', () => {
            let records = emptyRecords();
            for (let i = 0; i < 10; i++) records = recordResult(records, result([['A01', 3]], 100, 100, 10), i);
            const input = result([['B01', 0]], 0, 1, 0);
            input.journal.progress = [2, 0, 2, 1].map((step, index) => ({ fromStep: [0, 2, 0, 2][index], card: { id: 'B01', step } }));
            input.journal.declines = [{ card: { id: 'B01', step: 1 } }];
            const { records: next, entry } = recordResultDetails(records, input, 100);
            assert.equal(next.results.some(r => r.order === 11), false);
            assert.deepEqual(entry.paintings, [{ id: 'B01', step: 2 }]);
            assert.deepEqual(next.counts.B01, [0, 0, 1, 0]);
            recordResult(next, result([['B01', 3]]), 101);
            assert.deepEqual(entry.paintings, [{ id: 'B01', step: 2 }]);
        });

        await t.test('four disjoint rankings retain forty results independently of journal credit', () => {
            let records = emptyRecords();
            for (let group = 0; group < 4; group++) for (let i = 0; i < 10; i++) {
                const input = result([['A01', 0]], 0, 0, 0); input.maxCredit = 0;
                const metric = ['fame', 'day', 'shipped', 'maxCredit'][group];
                if (metric === 'shipped') input.shipped = Array(100 + i).fill({});
                else input[metric] = 100 + i;
                records = recordResult(records, input, i);
            }
            assert.equal(records.results.length, 40);
            assert.equal(rankedResults(records, 'maxCredit')[0].maxCredit, 109);
            assert.equal(records.totalGames, 40); assert.equal(records.counts.A01[0], 40);
        });

        await t.test('ranking saves game credit even when journal has no credit event', () => {
            const input = result([]); input.maxCredit = 3;
            const records = recordResult(emptyRecords(), input, 0);
            assert.equal(records.results[0].maxCredit, 3);
            input.maxCredit = 8;
            input.journal.credit = { value: 99, day: 1, order: 1 };
            assert.equal(recordResult(records, input, 1).results.find(entry => entry.order === 2).maxCredit, 8);
        });

        {



const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");


const { emptyRecords, recordResult } = await import("../../../src/game/personalRecords.js");
function loadStore(t, manager) {
            return loadOrchestrator(t, new URL('../../../src/game/galleryRecords.js', import.meta.url), {
                './gameData.js': { gameData: () => manager },
            });
        }
const result = (requests, progress = []) => ({ fame: 1, day: 1, maxCredit: 3, shipped: [], journal: {
            requests: requests.map(card => ({ card })), progress: progress.map(card => ({ card, fromStep: 0 })), declines: [], credit: null,
        } });
await t.test('初期カード・追加入手・返却済みカードを残し、最高ステップを維持する', () => {
            const previous = { ...emptyRecords(), unlocked: true, cards: { A01: 2, B01: 3 } };
            const next = recordResult(previous, result(
                [{ id: 'A01', step: 0 }, { id: 'A02', step: 0 }, { id: 'C01', step: 0 }],
                [{ id: 'A01', step: 1 }, { id: 'C01', step: 2 }],
            ));
            assert.equal(next.unlocked, true);
            assert.deepEqual(next.cards, { A01: 2, B01: 3, A02: 0, C01: 2 });
            assert.deepEqual(previous, { ...emptyRecords(), unlocked: true, cards: { A01: 2, B01: 3 } });
        });
        }
}
});
