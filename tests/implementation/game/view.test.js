import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { installDom } = await import("../../helpers/dom.js");

        const { CardStub } = await import("../../helpers/cardStub.js");

        const { deferred, flushTasks, loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        async function setup(t, { onFinished } = {}) {
            let mounted;
            t.after(() => mounted?.dispose());
            const { root } = installDom(t), start = deferred(), animations = [], released = [], presentations = [];
            const settings = JSON.parse(await readFile(new URL('../../../public/data/cards.json', import.meta.url), 'utf8'));
            for (const card of settings.cards) for (const step of card.steps) { step.playEffects = []; step.achievementEffects = []; }
            let handlers, startSignal, animate = false, cleared = 0, reset = 0, cancelled = 0, disposedNotices = false;
            let recover = async () => {};
            const notices = { busy: false, sync() {}, dispose() { disposedNotices = true; } };
            const presentation = {
                initialize(definitions, state) { this.initial = { definitions, state }; },
                startDay(initial, change, signal) { startSignal = signal; return start.promise.then(() => { if (!signal.aborted) change(); }); },
                beginAction(...args) { this.action = args; }, hasAnimation: () => animate,
                animate(state, render, achievement, recycle, dayEnd) {
                    const gate = deferred(); animations.push({ gate, state, render, achievement, recycle, dayEnd }); return gate.promise;
                },
                present(scroll, state, callbacks) {
                    for (const selector of ['.GameDie', '.DieFaces', '.GameTabs', '.GameStatus', '.GameChoice'])
                        assert.equal(scroll.querySelector(selector), null, `before presentation: ${selector}`);
                    handlers = callbacks; presentations.push({ scroll, state, callbacks });
                },
                field: state => state.field, hand: state => state.hand, stock: state => state,
                setAchievable() {}, searchFaces(goal) { this.searched = goal; },
                clear() { cleared++; }, reset() { reset++; }, cancelEffects() { cancelled++; },
                recover: (...args) => recover(...args),
            };
            const { mountGame } = await loadOrchestrator(t, new URL('../../../src/game/view.js', import.meta.url), {
                './Card.js': { Card: CardStub },
                './cardDetail.js': { showCardDetail() { throw new Error('Card detail belongs to browser verification'); } },
                '../cardIcons.js': { dieFaceIcon() { throw new Error('legacy face icon generation'); }, releasePaintingIcons: node => released.push(node) },
                './effectNotices.js': { createEffectNotices: () => notices },
            });
            const retained = document.createElement('aside'); root.append(retained);
            mounted = mountGame(root, settings, presentation, onFinished);
            const x = { root, mounted, game: mounted.session.game, presentation, animations, notices, retained, released,
                get handlers() { return handlers; }, get startSignal() { return startSignal; }, presentations,
                animate(value) { animate = value; },
                recover(fn) { recover = fn; },
                cleanupCounts: () => ({ cleared, reset, cancelled, disposedNotices }),
                async releaseStart() { start.resolve(); await flushTasks(); },
                async ready() {
                    await x.releaseStart();
                    const request = x.game.state.rollRequest;
                    handlers.beginRoll(request.id);
                    handlers.completeRoll(request.id, request.ids.map(id => ({ id, status: 'settled', index: 0 })));
                    await flushTasks(); assert.equal(x.game.state.phase, 'play');
                } };
            return x;
        }

        await t.test('正式presentationを初期化し、自動日次開始と物理ロール結果をsessionへ接続する', async t => {
            const x = await setup(t), s = x.game.state;
            assert.equal(x.presentation.initial.definitions, x.game.definitions);
            assert.equal(x.presentation.initial.state, s); assert.equal(x.retained.isConnected, true);
            assert.equal(s.phase, 'awaitingStart'); assert.equal(x.handlers.waiting, true);
            assert.equal(x.handlers.canStartRoll(), false);
            await x.ready();
            assert.equal(x.handlers.waiting, false); assert.equal(s.hand.length, 4);
            assert.ok(s.dice.every(die => die.current === 0));
            const goal = document.createElement('span'); goal.dataset.goalCondition = JSON.stringify({ color: 'red' }); x.root.append(goal);
            const event = await goal.click(); assert.equal(event.defaultPrevented, true);
            assert.deepEqual(x.presentation.searched, { color: 'red' });
            assert.equal(x.root.querySelector('[data-game-end-day]').disabled, false);
        });

        await t.test('ステップ変更は手札ボタンで適用し、演出後に有効化し連続要求へ進む', async t => {
            const x = await setup(t); await x.ready();
            const s = x.game.state, card = s.hand[0], target = s.hand[1];
            x.game.definitions[card.id].steps[0].playEffects = [2, 0].map(step => ({ type: 'changeCardStep', step }));
            x.animate(true); x.handlers.cardActions(card.id)[0].run();
            assert.equal(x.root.querySelector('.GameChoice'), null);
            assert.equal(x.handlers.cardActions(target.id)[0].enabled, false);
            assert.equal(x.root.querySelector('[data-game-end-day]').disabled, true);
            x.animations[0].gate.resolve(); await flushTasks(); x.animate(false);
            const first = x.handlers.cardActions(target.id)[0];
            assert.equal(first.id, 'applyStep'); assert.equal(first.run(), true); assert.equal(target.step, 2);
            assert.equal(first.run(), false);
            assert.equal(x.root.querySelector('.GameChoice'), null);
            assert.equal(x.handlers.cardActions(target.id)[0].run(), true); assert.equal(target.step, 0);
            assert.equal(s.pending, null);
            assert.equal(x.handlers.cardActions(target.id)[0].id, 'play');
        });

        await t.test('カード操作をdispatchし、演出中の操作をロックして完了後に選択と操作を復帰する', async t => {
            const x = await setup(t); await x.ready();
            const s = x.game.state, card = s.hand[0];
            x.handlers.toggleDie(s.dice[0].id); x.animate(true);
            const action = x.handlers.cardActions(card.id)[0]; assert.equal(action.run(), true);
            assert.equal(s.field.at(-1).id, card.id);
            assert.deepEqual(x.presentation.action[0], { kind: 'play', id: card.id });
            assert.equal(x.animations.length, 1); assert.equal(x.handlers.waiting, true);
            assert.deepEqual(x.handlers.selectedDice, []);
            assert.deepEqual(x.handlers.toggleDie(s.dice[1].id), []);
            assert.equal(x.handlers.canChangeAll(), false);
            assert.equal(x.handlers.cardActions(s.hand[0].id)[0].run(), false);
            assert.ok(x.root.querySelectorAll('[data-game-action]').every(node => node.disabled));
            x.animations[0].gate.resolve(); await flushTasks();
            assert.equal(x.handlers.waiting, false);
            assert.equal(x.root.querySelector('[data-game-end-day]').disabled, false);
            assert.equal(x.handlers.cardActions(s.hand[0].id)[0].enabled, true);
        });

        await t.test('通知表示中も効果の選択待ちを表示し、確定後に後続効果と操作を復帰する', async t => {
            const x = await setup(t); await x.ready(); x.notices.busy = true;
            const s = x.game.state, card = s.hand[0];
            x.game.definitions[card.id].steps[0].playEffects = [{ type: 'changeColor', color: 'red' }, { type: 'drawCards', count: 1 }];
            x.handlers.cardActions(card.id)[0].run();
            assert.equal(s.pending.kind, 'dice');
            assert.equal(x.root.querySelector('.GameChoice'), null);
            assert.equal(x.root.querySelector('[data-game-end-day]').disabled, true);
            assert.equal(x.handlers.canConfirmDiceEffect(), false);
            const id = s.dice[0].id;
            x.handlers.toggleDie(id);
            assert.equal(x.handlers.canConfirmDiceEffect(), true);
            x.handlers.confirmDiceEffect();
            assert.equal(s.pending, null); assert.equal(s.hand.length, 4);
            const die = s.dice.find(die => die.id === id);
            assert.equal(die.faces[die.current].color, 'red');
            assert.equal(x.root.querySelector('.GameChoice'), null);
            assert.equal(x.root.querySelector('[data-game-end-day]').disabled, false);
        });

        await t.test('通知表示中もカード操作・選択・物理ロールへ進み、演出の制限は維持する', async t => {
            const x = await setup(t); await x.ready();
            x.notices.busy = true;
            assert.equal(x.handlers.waiting, false);
            assert.equal(x.handlers.canChangeAll(), true);
            const card = x.game.state.hand[0];
            x.game.definitions[card.id].steps[0].playEffects = [{ type: 'reroll' }];
            assert.equal(x.handlers.cardActions(card.id)[0].run(), true);
            assert.equal(x.handlers.diceEffectSelection.effectType, 'reroll');
            x.handlers.toggleDie(x.game.state.dice[0].id);
            x.handlers.confirmDiceEffect();
            assert.equal(x.handlers.canStartRoll(), true);
            const request = x.game.state.rollRequest;
            x.handlers.beginRoll(request.id);
            x.handlers.completeRoll(request.id, request.ids.map(id => ({ id, status: 'settled', index: 0 })));
            x.animate(true);
            x.handlers.cardActions(x.game.state.hand[0].id)[0].run();
            assert.equal(x.handlers.waiting, true);
            assert.equal(x.handlers.canStartRoll(), false);
            x.animations[0].gate.resolve(); await flushTasks();
            assert.equal(x.handlers.waiting, false);
        });

        await t.test('初日演出中のdisposeは自動開始を抑止し、DOMとイベントを解放する', async t => {
            const x = await setup(t), before = x.presentations.length;
            x.mounted.dispose(); assert.equal(x.startSignal.aborted, true);
            assert.equal(x.root.querySelector('.GameBoard'), null); assert.equal(x.retained.isConnected, true);
            assert.equal(x.root.listeners.get('click').length, 0);
            assert.deepEqual(x.cleanupCounts(), { cleared: before + 1, reset: 1, cancelled: 1, disposedNotices: true });
            await x.releaseStart(); assert.equal(x.game.state.rollRequest, null);
            assert.equal(x.game.state.phase, 'awaitingStart'); assert.equal(x.presentations.length, before);
            assert.ok(x.released.length > 0);
        });

        await t.test('演出完了をdispose後に受けても再描画・ロール確定・後続処理を実行しない', async t => {
            const x = await setup(t); await x.ready(); x.animate(true);
            x.handlers.cardActions(x.game.state.hand[0].id)[0].run();
            const animation = x.animations[0], callbacks = x.handlers;
            x.mounted.dispose(); const before = x.presentations.length;
            // A delayed presentation callback can arrive before its promise settles.
            animation.render(); animation.gate.resolve();
            callbacks.completeRoll(-1, []); await flushTasks();
            assert.equal(x.presentations.length, before);
            assert.equal(x.root.querySelector('.GameBoard'), null);
        });

        await t.test('presentation省略時はDOMとゲームを生成せず拒否する', async t => {
            const { root } = installDom(t);
            const { mountGame } = await loadOrchestrator(t, new URL('../../../src/game/view.js', import.meta.url), {
                './Card.js': { Card: CardStub },
                '../cardIcons.js': { releasePaintingIcons() {} },
                './cardDetail.js': { showCardDetail() {} },
                './effectNotices.js': { createEffectNotices() { throw new Error('must not create notices'); } },
            });
            for (const presentation of [undefined, null]) assert.throws(() => mountGame(root, {}, presentation), /requires a presentation/);
            assert.equal(root.children.length, 0);
        });

        await t.test('正式表示へ渡す前にも旧ダイス一覧・面アイコン・タブ・選択dialogを生成しない', async t => {
            const x = await setup(t); await x.ready();
            for (const { scroll } of x.presentations) {
                for (const selector of ['.GameDie', '.DieFaces', '.GameTabs', '.GameStatus', '.GameChoice'])
                    assert.equal(scroll.querySelector(selector), null, selector);
            }
        });

        for (const outcome of ['complete', 'reject']) await t.test(`dispose後の達成演出（${outcome}）はゲーム状態と後続処理に触れない`, async t => {
            const x = await setup(t); await x.ready();
            const s = x.game.state, card = s.hand[0], die = s.dice[0];
            x.game.definitions[card.id].steps[0].goals = [{ ...die.faces[die.current] }];
            x.handlers.cardActions(card.id)[0].run();
            x.animate(true); x.handlers.toggleDie(die.id);
            assert.equal(x.handlers.cardActions(card.id)[0].run(), true);
            assert.equal(s.achievement.id, card.id);
            const animation = x.animations[0]; x.mounted.dispose();
            const before = JSON.stringify(s), presented = x.presentations.length;
            const errors = t.mock.method(console, 'error', () => {});
            if (outcome === 'complete') {
                assert.deepEqual(animation.achievement(), []);
                assert.deepEqual(animation.recycle(-1), []);
                assert.deepEqual(animation.dayEnd({}), []);
                animation.gate.resolve();
            } else animation.gate.reject(new Error('破棄後に届いたエラー'));
            await flushTasks();
            assert.equal(JSON.stringify(s), before); assert.equal(x.presentations.length, presented);
            assert.equal(errors.mock.callCount(), 0);
        });

        await t.test('達成の演出コールバックは現在のsessionを進め、報酬前の移動イベントを返す', async t => {
            const x = await setup(t); await x.ready();
            const s = x.game.state, card = s.hand[0], die = s.dice[0];
            x.game.definitions[card.id].steps[0].goals = [{ ...die.faces[die.current] }];
            x.handlers.cardActions(card.id)[0].run(); x.animate(true); x.handlers.toggleDie(die.id);
            x.handlers.cardActions(card.id)[0].run();
            const animation = x.animations[0]; assert.equal(s.achievement.id, card.id);
            assert.deepEqual(animation.achievement(), x.game.deckEvents);
            assert.equal(s.achievement, null); assert.equal(s.discard.at(-1).id, card.id); assert.equal(card.step, 1);
            animation.gate.resolve(); await flushTasks(); assert.equal(x.handlers.waiting, false);
        });

        await t.test('演出失敗から現在状態へ復帰し、通知を表示して操作を戻す', async t => {
            const x = await setup(t); await x.ready(); x.animate(true);
            let recovered = 0;
            x.recover(async (state, render) => { assert.equal(state, x.game.state); recovered++; render(); });
            const errors = t.mock.method(console, 'error', () => {});
            x.handlers.cardActions(x.game.state.hand[0].id)[0].run();
            x.animations[0].gate.reject(new Error('描画できない')); await flushTasks();
            assert.equal(recovered, 1); assert.equal(errors.mock.callCount(), 1);
            assert.match(x.root.querySelector('.GameAnimationNotice').textContent, /現在のゲーム状態/);
            assert.equal(x.handlers.waiting, false); assert.equal(x.root.querySelector('[data-game-end-day]').disabled, false);
        });

        await t.test('復旧の待機中にdisposeした場合は遅延したcleanupをdispatchしない', async t => {
            const x = await setup(t); await x.ready(); x.animate(true);
            const recovery = deferred(); let recovering = false;
            x.recover(() => { recovering = true; return recovery.promise; });
            const errors = t.mock.method(console, 'error', () => {});
            x.handlers.cardActions(x.game.state.hand[0].id)[0].run();
            x.animations[0].gate.reject(new Error('復旧へ移る')); await flushTasks(); assert.equal(recovering, true);
            x.mounted.dispose();
            // Represents a cleanup request left by the presentation while recovery awaits.
            x.game.state.dayEndRequest = { kind: 'cleanup' };
            const dispatch = t.mock.method(x.mounted.session, 'dispatch');
            recovery.resolve(); await flushTasks();
            assert.equal(dispatch.mock.callCount(), 0); assert.equal(errors.mock.callCount(), 0);
        });

        await t.test('日末の演出完了を待って確定結果を引き渡し、盤面はdisposeまで保持する', async t => {
            let finished = 0;
            const x = await setup(t, { onFinished: () => { finished++; } }); await x.ready();
            x.game.state.credit = 0; x.animate(true);
            await x.root.querySelector('[data-game-end-day]').click();
            assert.equal(x.game.state.phase, 'play');
            await x.root.querySelector('.GameConfirmationActions').children[1].click();
            const animation = x.animations[0]; assert.equal(finished, 0);
            while (x.game.state.dayEndRequest) {
                const request = x.game.state.dayEndRequest;
                assert.deepEqual(animation.dayEnd(request), x.game.deckEvents);
            }
            assert.equal(x.game.state.phase, 'finished'); assert.equal(finished, 0);
            animation.gate.resolve(); await flushTasks();
            assert.equal(finished, 1); assert.ok(x.root.querySelector('.GameBoard'));
            assert.equal(x.cleanupCounts().reset, 0);
            animation.render(); assert.equal(finished, 1);
            x.mounted.dispose();
            assert.equal(x.root.listeners.get('click').length, 0); assert.equal(x.cleanupCounts().reset, 1);
        });

        await t.test('仕事終了確認の戻る・Escapeは状態と選択を維持し、破棄時に背面を復元する', async t => {
            const x = await setup(t); await x.ready();
            const s = x.game.state, die = s.dice[0];
            x.handlers.toggleDie(die.id);
            const before = JSON.stringify(s);
            const end = x.root.querySelector('[data-game-end-day]');
            await end.click(); await end.click();
            assert.equal(x.root.querySelectorAll('.GameConfirmationOverlay').length, 1);
            assert.equal(x.retained.inert, true);
            await document.emit('keydown', { key: 'Escape' });
            assert.ok(x.root.querySelector('.GameConfirmationOverlay'));
            await x.root.querySelector('.GameConfirmationActions').children[0].click();
            assert.equal(JSON.stringify(s), before);
            assert.deepEqual(x.handlers.toggleDie(die.id), []);
            assert.equal(x.retained.inert, false);
            await end.click(); x.mounted.dispose();
            assert.equal(x.root.querySelector('.GameConfirmationOverlay'), null);
            assert.equal(x.retained.inert, false);
        });

        for (const [effect, flag] of [['gainStockCards', 'stockSelection'], ['exchangeCards', 'handReturnSelection']]) {
            await t.test(`通知表示中も${effect}の対象選択へ接続する`, async t => {
                const x = await setup(t); await x.ready(); x.notices.busy = true;
                const s = x.game.state, card = s.hand[0];
                x.game.definitions[card.id].steps[0].playEffects = [{ type: effect, count: 1 }];
                assert.equal(x.handlers.cardActions(card.id)[0].run(), true);
                assert.equal(x.handlers[flag], true);
                assert.equal(x.handlers.waiting, false);
                assert.equal(x.root.querySelector('[data-game-end-day]').disabled, true);
            });
        }

        await t.test('通常ダイス候補は正式リストへ渡し、古い要求の二重確定を拒み、獲得ロールへ接続する', async t => {
            const x = await setup(t); await x.ready();
            const s=x.game.state, before=s.dice.length, card=s.hand[0];
            x.game.definitions[card.id].steps[0].playEffects=[{type:'gainNormalDice',count:2,lifetime:'temporary'}];
            x.handlers.cardActions(card.id)[0].run();
            const first=x.handlers.candidateRequest, acquire=x.handlers.acquireCandidate;
            assert.equal(first,s.pending);assert.equal(x.root.querySelector('.GameChoice'),null);
            assert.equal(first.options.length,3);assert.equal(first.options[0].faces.length,6);
            assert.equal(first.acquisitionIndex,1);assert.equal(first.acquisitionCount,2);
            assert.equal(x.handlers.canChangeAll(),false);
            const faces=structuredClone(first.options[1].faces);
            acquire(first,'1');
            const second=x.handlers.candidateRequest;
            assert.notEqual(second,first);assert.equal(second.acquisition,first.acquisition);
            assert.equal(second.acquisitionIndex,2);assert.equal(second.acquisitionCount,2);
            assert.equal(s.dice.length,before+1);assert.equal(s.dice.at(-1).current,null);
            acquire(first,'1');assert.equal(s.pending,second);
            x.handlers.acquireCandidate(second,'2');
            assert.equal(s.pending,null);assert.equal(x.handlers.candidateRequest,null);
            assert.equal(s.dice.length,before+2);assert.deepEqual(s.dice[before].faces,faces);
            assert(s.dice.slice(before).every(die=>die.lifetime==='temporary'));
            const request=s.rollRequest;assert.equal(request.reason,'acquire');
            x.handlers.beginRoll(request.id);
            x.handlers.completeRoll(request.id,request.ids.map(id=>({id,status:'settled',index:2})));
            assert.equal(s.rollRequest,null);assert.equal(s.pending,null);
            assert(s.dice.slice(before).every(die=>die.current===2));
        });

        for (const effect of [{type:'changeColor',color:'red'}, {type:'changeMaterial',material:'brush'},
            {type:'changeSpecialFace',face:'fame1'}, {type:'useDie',count:2}, {type:'reroll'}]) {
            await t.test(`ダイス効果 ${effect.type} の個数・対象・解除・連続選択と古い確定を検証する`, async t => {
                const x = await setup(t); await x.ready();
                const s = x.game.state, card = s.hand[0], ids = s.dice.map(die => die.id);
                x.game.definitions[card.id].steps[0].playEffects = [effect, {type:'changeColor',color:'blue'}];
                x.handlers.cardActions(card.id)[0].run();
                assert.equal(x.root.querySelector('.GameChoice'), null);
                assert.equal(x.handlers.canConfirmDiceEffect(), false);
                const old = x.handlers;
                const n = effect.type === 'useDie' ? 2 : 1;
                for (const id of ids.slice(0,n)) x.handlers.toggleDie(id);
                assert.equal(x.handlers.canConfirmDiceEffect(), true);
                x.handlers.toggleDie(ids[n]);
                assert.equal(x.handlers.canConfirmDiceEffect(), effect.type === 'reroll');
                x.handlers.toggleDie(ids[n]);
                x.handlers.toggleDie(ids[0]);
                assert.equal(x.handlers.canConfirmDiceEffect(), n > 1 && effect.type === 'reroll');
                x.handlers.toggleDie(ids[0]);
                x.handlers.confirmDiceEffect();
                if (effect.type === 'reroll') {
                    assert.equal(s.rollRequest.reason, 'effect');
                    assert.deepEqual(s.rollRequest.ids, [ids[0]]);
                    const request = s.rollRequest;
                    x.handlers.beginRoll(request.id);
                    x.handlers.completeRoll(request.id, request.ids.map(id => ({id,status:'settled',index:0})));
                }
                assert.equal(s.pending.effectType, 'changeColor');
                assert.deepEqual(x.handlers.selectedDice, []);
                assert.equal(x.handlers.canConfirmDiceEffect(), false);
                const pending = s.pending;
                old.confirmDiceEffect();
                assert.equal(s.pending, pending);
                if (effect.type === 'useDie') assert.deepEqual(x.handlers.toggleDie(ids[0]), []);
                const valid = s.pending.options[0].id;
                x.handlers.toggleDie(valid); x.handlers.confirmDiceEffect();
                assert.equal(s.pending, null);
                assert.equal(s.dice.find(d => d.id === valid).faces[0].color, 'blue');
            });
        }

        await t.test('演出中・破棄後の効果確定を拒否し、使用済みと未確定を選択しない', async t => {
            const x = await setup(t); await x.ready();
            const s = x.game.state, card = s.hand[0];
            s.dice[1].used = true; s.dice[2].current = null;
            x.game.definitions[card.id].steps[0].playEffects = [{type:'changeColor',color:'red'}];
            x.animate(true); x.handlers.cardActions(card.id)[0].run();
            assert.deepEqual(s.pending.options.map(o=>o.id),[s.dice[0].id]);
            assert.equal(x.handlers.canConfirmDiceEffect(),false);
            assert.deepEqual(x.handlers.toggleDie(s.dice[0].id),[]);
            x.animations[0].gate.resolve(); await flushTasks();
            assert.deepEqual(x.handlers.toggleDie(s.dice[1].id),[]);
            assert.deepEqual(x.handlers.toggleDie(s.dice[2].id),[]);
            x.handlers.toggleDie(s.dice[0].id);
            assert.equal(x.handlers.canConfirmDiceEffect(),true);
            const callbacks=x.handlers, pending=s.pending;
            x.mounted.dispose(); callbacks.confirmDiceEffect();
            assert.equal(s.pending,pending);
        });

        await t.test('動きを減らす設定でも正式操作から同期達成と後続効果へ進む', async t => {
            const x = await setup(t); await x.ready();
            t.mock.method(globalThis, 'matchMedia', () => ({ matches: true }));
            const s = x.game.state, card = s.hand[0], die = s.dice[0];
            x.game.definitions[card.id].steps[0].goals = [{ ...die.faces[die.current] }];
            x.game.definitions[card.id].steps[0].achievementEffects = [{ type: 'changeFame', amount: 2 }];
            x.handlers.cardActions(card.id)[0].run();
            x.handlers.toggleDie(die.id);
            const fame = s.fame;
            assert.equal(x.handlers.cardActions(card.id)[0].run(), true);
            assert.equal(s.achievement, null);
            assert.equal(s.dice[0].used, true);
            assert.equal(s.fame, fame + 2);
        });
    },
});
