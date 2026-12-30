import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        // 他ソース・実行環境・協調先とのインタフェース。
        const { DiceGroup } = await import("../../../src/dice/DiceGroup.js");

        const faces = Array.from({ length: 6 }, () => ({ color: 'blue', material: 'pastel' }));

        const add = (group, id) => group.add({ id, faces });

        await t.test('床上のダイスは確定し、水平に積み重なった上側だけ再投入して床上で確定する', async () => {
            const group = new DiceGroup({ random: () => .37 });
            const lower = add(group, 'lower'), upper = add(group, 'upper');
            const pending = group.roll();
            try {
                for (const [die, height] of [[lower, 1], [upper, 3]]) {
                    die.body.position.set(0, height, 0);
                    die.body.quaternion.set(0, 0, 0, 1);
                    die.body.velocity.setZero(); die.body.angularVelocity.setZero();
                    die.body.force.setZero(); die.body.torque.setZero();
                    die.body.aabbNeedsUpdate = true;
                    die.body.sleep();
                }
                for (let i = 0; i < 33; i++) group.step(1 / 60);
                assert.equal(lower.state, 'settled');
                assert.equal(upper.state, 'rolling');
                assert.equal(upper.result, null);
                const lowerPosition = lower.body.position.clone();
                const lowerQuaternion = lower.body.quaternion.clone();
                const lowerResult = lower.result;
                for (let i = 0; i < 30 && upper.attempts === 0; i++) group.step(1 / 60);
                assert.equal(upper.attempts, 1);
                assert.equal(upper.state, 'rolling');
                assert.ok(upper.body.position.y >= 5);
                for (let i = 0; i < 3600 && upper.state === 'rolling'; i++) group.step(1 / 60);
                assert.ok((await pending).every(result => result.status === 'settled'));
                assert.ok(upper.body.position.y < 2);
                assert.deepEqual(lower.body.position, lowerPosition);
                assert.deepEqual(lower.body.quaternion, lowerQuaternion);
                assert.deepEqual(lower.result, lowerResult);
            } finally { group.dispose(); await pending; }
        });

        await t.test('一部確定では完了せず、全対象の確定後に順序とIDを保って結果を返す', async () => {
            const group = new DiceGroup();
            const a = add(group, 'a'), b = add(group, 'b'), c = add(group, 'c');
            let completed = false;
            const promise = group.roll(['b', 'a']).then(results => { completed = true; return results; });
            try {
                assert.equal(c.state, 'ready');
                b.settle(4);
                await new Promise(resolve => setImmediate(resolve));
                assert.equal(completed, false);
                assert.equal(group.rolling, true);
                a.settle(1);
                const results = await promise;
                assert.ok(results.every(result => result.status === 'settled'));
                assert.deepEqual(results.map(result => [result.id, result.index]), [['b', 4], ['a', 1]]);
                assert.equal(completed, true);
                assert.equal(group.rolling, false);
                assert.equal(c.state, 'ready');
            } finally { group.dispose(); await promise; }
        });

        await t.test('物理シミュレーションで停止し、上面・返却結果が一致する', async () => {
            const group = new DiceGroup({ random: () => .37 });
            add(group, 'a'); add(group, 'b');
            const pending = group.roll();
            for (let i = 0; i < 3600 && group.dice.some(die => die.state === 'rolling'); i++) group.step(1 / 60);
            const results = await pending;
            for (const result of results) {
                assert.equal(result.status, 'settled');
                assert.equal(result.index, group.get(result.id).top.index);
                assert.ok(group.get(result.id).top.alignment > .99);
            }
            assert.ok(group.collisions > 0);
            group.dispose();
            assert.equal(group.world.bodies.length, 0);
        });

        await t.test('破棄は群の待機を解決し、全対象と物理資源を解放する', async () => {
            const group = new DiceGroup();
            add(group, 'a'); add(group, 'b');
            const pending = group.roll();
            group.dispose();
            assert.ok((await pending).every(result => result.status === 'cancelled'));
            assert.equal(group.dice.length, 0);
            assert.throws(() => add(group, 'c'), /disposed/);
        });

        await t.test('12個の繰り返しロールと対象外の姿勢・結果保持', async () => {
            let seed = 729;
            const group = new DiceGroup({ random: () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; } });
            for (let i = 0; i < 12; i++) add(group, `die-${i}`);
            for (let round = 0; round < 4; round++) {
                const targets = round === 0 ? group.dice : group.dice.slice(0, 8);
                const excluded = group.dice.slice(8).map(die => ({ result: die.result, position: die.body.position.clone(), quaternion: die.body.quaternion.clone() }));
                const initialScale = group.fieldScale;
                const pending = group.roll(targets.map(die => die.id));
                for (let i = 0; i < 3600 && targets.some(die => die.state === 'rolling'); i++) group.step(1 / 60);
                const results = await pending;
                assert.ok(results.every(result => result.status === 'settled'), JSON.stringify(results));
                for (const die of targets) assert.equal(die.current, die.top.index);
                if (round > 0) group.dice.slice(8).forEach((die, i) => {
                    assert.deepEqual(die.result, excluded[i].result);
                    const ratio = group.fieldScale / initialScale;
                    assert.ok(Math.abs(die.body.position.x - excluded[i].position.x * ratio) < 1e-9);
                    assert.ok(Math.abs(die.body.position.z - excluded[i].position.z * ratio) < 1e-9);
                    assert.equal(die.body.position.y, excluded[i].position.y);
                    assert.deepEqual(die.body.quaternion, excluded[i].quaternion);
                });
            }
            group.dispose();
        });

        await t.test('停止したダイスはprepare単体で空中へ戻り、回転して再ロールできる', async () => {
            const group = new DiceGroup({ random: () => .37 });
            const die = add(group, 'prepare');
            async function finishRoll() {
                const pending = die.roll();
                for (let i = 0; i < 3600 && die.state === 'rolling'; i++) group.step(1 / 60);
                assert.equal((await pending).status, 'settled');
            }
            try {
                await finishRoll();
                assert.ok(die.body.position.y < 1.3);
                const { x, z } = die.body.position;
                die.prepare();
                assert.equal(die.result, null);
                assert.equal(die.state, 'ready');
                assert.equal(die.body.position.y, 4.5);
                assert.equal(die.body.position.x, x); assert.equal(die.body.position.z, z);
                const before = die.body.quaternion.clone();
                for (let i = 0; i < 60; i++) {
                    group.step(1 / 60);
                    assert.ok(die.body.position.y - Math.sqrt(3) / 2 > 0);
                }
                assert.notDeepEqual(die.body.quaternion, before);
                await finishRoll();
                assert.equal(die.result.index, die.top.index);
            } finally { group.dispose(); }
        });

        for (const condition of ['moving', 'raised']) await t.test(
            condition === 'moving' ? '12秒を超えて未停止の対象だけを再投入し、確定済み対象を保持する' :
                '高さ1.45の不適切な静止が0.8秒を超えた対象だけを再投入する', async () => {
                const group = new DiceGroup({ random: () => .37 });
                const retry = add(group, 'retry'), fixed = add(group, 'fixed');
                const pending = group.roll();
                // 再投入条件を保つため物理更新だけを止める。再投入・拡大は実処理を使う。
                group.world.step = () => {};
                fixed.settle(2);
                const before = { result: fixed.result, position: fixed.body.position.clone(), quaternion: fixed.body.quaternion.clone() };
                try {
                    retry.body.position.set(0, condition === 'moving' ? 3 : 1.45, 0);
                    retry.body.quaternion.set(0, 0, 0, 1);
                    retry.body.velocity.set(condition === 'moving' ? 1 : 0, 0, 0);
                    retry.body.angularVelocity.setZero();
                    // 1/32秒は二進数で正確に表せ、12秒の直前/直後を丸め誤差なしで検査できる。
                    const step = 1 / 32, beforeThreshold = condition === 'moving' ? 12 : 25 / 32;
                    for (let i = 0; i < beforeThreshold / step; i++) group.step(step);
                    assert.equal(retry.attempts, 0);
                    assert.equal(retry.state, 'rolling');
                    assert.equal(retry.result, null);
                    assert.equal(group.fieldScale, 1);
                    group.step(step);
                    assert.equal(retry.attempts, 1);
                    assert.equal(retry.elapsed, 0);
                    assert.equal(retry.quiet, 0);
                    assert.ok(retry.body.position.y >= 5 && retry.body.position.y <= 7);
                    assert.ok(retry.body.velocity.length() > 0);
                    assert.equal(retry.state, 'rolling');
                    assert.equal(retry.result, null);
                    assert.equal(group.fieldScale, 1.03);
                    assert.equal(group.rolling, true);
                    assert.equal(fixed.attempts, 0);
                    assert.deepEqual(fixed.result, before.result);
                    assert.equal(fixed.body.position.x, before.position.x * group.fieldScale);
                    assert.equal(fixed.body.position.z, before.position.z * group.fieldScale);
                    assert.equal(fixed.body.position.y, before.position.y);
                    assert.deepEqual(fixed.body.quaternion, before.quaternion);
                } finally { group.dispose(); await pending; }
            });

        {
const { DiceGroup } = await import("../../../src/dice/DiceGroup.js");

const faces=[{material:'brush',color:'orange'},{material:'brush',color:'orange'},
            {material:'brush',color:'green'},{material:'pastel',color:'orange'},
            {material:'airbrush',color:'blue'},{special:'fame1'}];
await t.test('群は一致するダイスだけを返し、消費状態・出目・姿勢を変更しない',()=>{
            const group=new DiceGroup();const a=group.add({id:'a',faces});
            const b=group.add({id:'b',faces:Array.from({length:6},()=>({material:'brush',color:'green'}))});
            a.begin();a.settle(2);a.setConsumed(true);
            const before={result:a.result,position:a.body.position.clone(),quaternion:a.body.quaternion.clone(),consumed:a.consumed};
            assert.deepEqual(group.findFaces({material:'brush',color:'orange'}),[{id:'a',indices:[0,1],count:2}]);
            assert.deepEqual({result:a.result,position:a.body.position,quaternion:a.body.quaternion,consumed:a.consumed},before);
            assert.equal(b.state,'ready');group.dispose();
        });
await t.test('ロール中と消費済みも面構成検索の対象とし、状態を変えない',async()=>{
         const group=new DiceGroup();
         const faces=Array.from({length:6},()=>({material:'brush',color:'orange'}));
         const used=group.add({id:'used',faces});used.setConsumed(true);
         group.add({id:'rolling',faces});const pending=group.roll(['rolling']);
         assert.deepEqual(group.findFaces({material:'brush',color:'orange'}).map(hit=>[hit.id,hit.count]),[['used',6],['rolling',6]]);
         assert(used.consumed);assert(group.rolling);group.dispose();await pending;
        });
        }
},
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { DiceGroup } = await import("../../../src/dice/DiceGroup.js");

        const faces = Array.from({ length: 6 }, () => ({ color: 'blue', material: 'pastel' }));

        const add = (group, id) => group.add({ id, faces });

        await t.test('対象検証は全件を開始前に行い、消費済み・重複・存在しないIDを拒否', async () => {
            const group = new DiceGroup();
            const a = add(group, 'a'), b = add(group, 'b');
            b.setConsumed(true);
            await assert.rejects(group.roll(['a', 'b']));
            await assert.rejects(group.roll(['a', 'a']));
            await assert.rejects(group.roll(['unknown']));
            assert.equal(a.state, 'ready');
            assert.throws(() => add(group, 'a'));
            const pending = group.roll(['a']);
            await assert.rejects(group.roll(['a']));
            group.remove('a');
            assert.equal((await pending)[0].status, 'cancelled');
            group.dispose();
        });

        await t.test('初期の4列3行は固定配置で、注入した乱数を消費しない', () => {
            let calls = 0;
            const a = new DiceGroup({ random: () => { calls++; return 0; } });
            const b = new DiceGroup({ random: () => { calls++; return .99; } });
            try {
                for (let i=0;i<12;i++) { add(a,String(i)); add(b,String(i)); }
                assert.equal(calls,0);
                assert.deepEqual(a.dice.map(d=>d.body.position),b.dice.map(d=>d.body.position));
                assert.ok(a.get('1').body.position.x < a.get('0').body.position.x);
                assert.ok(a.get('4').body.position.z > a.get('0').body.position.z);
                assert.ok(a.dice.every(d=>d.body.position.y===4.5));
            } finally { a.dispose(); b.dispose(); }
        });
    },
});
