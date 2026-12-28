import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const layout = await import("../../../src/game/cardSceneLayout.js");

        const { identityPose } = await import("../../../src/game/cardSceneState.js");

        const { initializeAppVersion } = await import("../../../src/version.js");

        const { saveCardAlignment } = await import("../../../src/game/cardAlignmentPreferences.js");

        const { installDom } = await import("../../helpers/dom.js");

        const { CardStub } = await import("../../helpers/cardStub.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        async function setup(t) {
            let scene;
            t.after(() => scene?.dispose());
            const { root } = installDom(t); root.className = 'LayoutContent';
            initializeAppVersion();
            const values = new Map(); globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
            const canvas = document.createElement('canvas'); root.append(canvas);
            const frames = new Map(); let nextFrame = 0, draws = 0, finished = 0;
            for (const [key, value] of Object.entries({
                requestAnimationFrame: callback => { frames.set(++nextFrame, callback); return nextFrame; },
                cancelAnimationFrame: id => frames.delete(id),
            })) {
                const original = Object.getOwnPropertyDescriptor(globalThis, key);
                Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
                t.after(() => { if (original) Object.defineProperty(globalThis, key, original); else delete globalThis[key]; });
            }
            const released = [];
            const { createCardScene } = await loadOrchestrator(t, new URL('../../../src/game/cardScene.js', import.meta.url), {
                './Card.js': { Card: CardStub },
                '../cardIcons.js': { releasePaintingIcons: node => released.push(node) },
                './cardSceneLayout.js': { ...layout, sceneCardPose: (_screen, _state, where, placement) => {
                    const pose = identityPose(); pose.flip = where.area === 'deck' ? 180 : 0;
                    pose.matrix[12] = ['deck', 'hand', 'stock', 'field', 'discard', 'shipped'].indexOf(where.area) * 100;
                    pose.matrix[1] = placement.angle; pose.z = where.index; return pose;
                } },
            });
            const play = { begin() {}, sample() {}, finish() { finished++; }, cardDestinationMatrix: () => identityPose().matrix,
                cardMatrix: () => identityPose().matrix, shipmentMatrix: () => identityPose().matrix, releaseCanvas() {} };
            scene = createCardScene({ areas: new Map([['deck', { canvas }]]) }, play);
            const definitions = Object.fromEntries(['A01', 'A02', 'A03'].map(id => [id, { id, name: `作品${id}`, steps: [] }]));
            const state = { deck: [{ id: 'A01', step: 0 }], hand: [{ id: 'A02', step: 0 }], field: [], discard: [], shipped: [],
                stocks: { A: [{ id: 'A03', step: 0 }], B: [], C: [] }, public: { A: 'A03', B: null, C: null } };
            scene.onDraw(() => draws++); scene.initialize(definitions, state); scene.update();
            return { root, scene, definitions, state, released, draws: () => draws, finished: () => finished,
                wrapper: id => root.querySelector(`[data-scene-id="${id}"]`),
                tick(time) { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(time)); },
                pendingFrames: () => frames.size };
        }

        await t.test('整列切替で位置・元の角度・カード個体を保ち、演出途中から選択モードへ到着する', async t => {
            const x = await setup(t), component = x.scene.component('A02');
            const original = { ...x.scene.placement('A02', 'hand') };
            saveCardAlignment(true);
            assert.deepEqual(x.scene.placement('A02', 'hand'), { ...original, angle: 0 });
            assert.equal(x.scene.model.get('A02').pose.matrix[1], 0);
            saveCardAlignment(false); assert.deepEqual(x.scene.placement('A02', 'hand'), original);
            const next = structuredClone(x.state); next.hand.push(next.stocks.A.shift());
            const moving = x.scene.move(next, 100, 'acquire'); x.tick(0); x.tick(40);
            const pose = structuredClone(x.scene.model.get('A03').pose);
            saveCardAlignment(true); x.tick(40);
            assert.deepEqual(x.scene.model.get('A03').pose, pose);
            x.tick(100); await moving;
            assert.equal(x.scene.model.get('A03').pose.matrix[1], 0);
            assert.equal(x.scene.component('A02'), component); assert.equal(x.root.querySelectorAll('.CardSceneCard').length, 3);
        });

        await t.test('カード個体を保持して所属・表示層・到着状態を接続する', async t => {
            const x = await setup(t), component = x.scene.component('A03'), wrapper = x.wrapper('A03');
            assert.equal(wrapper.parentNode.classList.contains('panel'), true);
            assert.equal(x.scene.counts.stocks.A, 1); assert.equal(x.scene.counts.deck, 1);
            const next = structuredClone(x.state); next.hand.push(next.stocks.A.shift());
            const moving = x.scene.move(next, 100, 'acquire');
            assert.equal(wrapper.parentNode.classList.contains('moving'), true);
            assert.equal(wrapper.dataset.sceneArea, 'hand');
            assert.equal(wrapper.dataset.sceneCurrentArea, 'stock');
            x.tick(0); x.tick(100); await moving;
            assert.equal(x.scene.component('A03'), component);
            assert.equal(wrapper.parentNode.classList.contains('main'), true);
            assert.equal(wrapper.dataset.sceneCurrentArea, 'hand');
            assert.equal(x.scene.counts.hand, 2); assert.equal(x.scene.counts.stocks.A, 0);
            assert.equal(x.finished(), 1); assert.equal(wrapper.dataset.motion, '');
        });

        await t.test('同じ領域と現在ステップでは参照タブを保持し、領域移動とステップ更新では現在へ戻す', async t => {
            const x = await setup(t), component = x.scene.component('A02');
            component.faces.at(-1).onSelect(2);
            x.definitions.A02.name = '名前更新'; x.scene.draw();
            assert.equal(component.faces.at(-1).selected, 2);
            const count = component.faces.length; x.scene.draw(); assert.equal(component.faces.length, count);
            const next = structuredClone(x.state); next.field.push(next.hand.shift());
            x.scene.adopt(next); x.scene.update();
            assert.equal(component.faces.at(-1).selected, 0);
            component.faces.at(-1).onSelect(2); x.scene.showStep('A02', 1);
            assert.equal(component.faces.at(-1).current, 1); assert.equal(component.faces.at(-1).selected, 1);
            assert.equal(component.element.dataset.sceneCard, 'A02');
        });

        await t.test('裏面と捨て札下層の情報を隠し、busy中は達成可能なカードも操作できない', async t => {
            const x = await setup(t), back = x.scene.component('A01').element;
            assert.equal(back.getAttribute('aria-label'), '裏向きのカード');
            assert.equal(back.querySelector('.PaintingFront').getAttribute('aria-hidden'), 'true');
            assert.equal(x.wrapper('A01').inert, true);
            const next = structuredClone(x.state); next.discard.push(next.deck.shift(), next.hand.shift());
            x.scene.adopt(next); x.scene.update();
            assert.equal(x.wrapper('A01').getAttribute('aria-hidden'), 'true');
            assert.equal(x.wrapper('A02').getAttribute('aria-hidden'), 'false');
            assert.equal(back.querySelector('.PaintingFront').getAttribute('aria-hidden'), 'false');
            let inspected; x.scene.inspect(id => { inspected = id; });
            await x.scene.component('A02').element.click(); assert.equal(inspected, 'A02');
            inspected = null; x.scene.busy = true;
            assert.equal(x.wrapper('A02').style.pointerEvents, 'none');
            // Exercise the listener's own guard as well as the inert DOM boundary.
            await x.scene.component('A02').element.emit('click'); assert.equal(inspected, null);
            x.scene.busy = false; assert.equal(x.wrapper('A02').style.pointerEvents, 'auto');
            x.scene.adopt(x.state); x.scene.update(); x.scene.achievable('A02', true); x.scene.draw();
            assert.match(x.scene.component('A02').element.getAttribute('aria-label'), /達成可能/);
            assert.equal(x.scene.component('A02').element.classList.contains('state-achievable'), true);
        });

        await t.test('reset後の再初期化へ中断した移動の完了処理を持ち込まない', async t => {
            const x = await setup(t), old = x.scene.component('A02').element;
            const next = structuredClone(x.state); next.discard.push(next.hand.shift());
            const moving = x.scene.move(next, 100, 'old-move'); x.tick(0);
            x.scene.reset(); assert.equal(old.isConnected, false); assert.equal(x.scene.model, null);
            x.scene.initialize(x.definitions, x.state); x.scene.update();
            const before = x.draws(); await moving;
            assert.equal(x.draws(), before, '旧移動が再初期化後のシーンを再描画しない');
            assert.equal(x.scene.counts.hand, 1); assert.equal(x.finished(), 0);
            assert.notEqual(x.scene.component('A02').element, old);
            assert.ok(x.released.includes(old)); assert.equal(x.pendingFrames(), 0);
        });

        await t.test('disposeで移動を中断し、層・描画資源・予約フレームを解放する', async t => {
            const x = await setup(t), next = structuredClone(x.state);
            next.hand.push(next.deck.shift()); const moving = x.scene.move(next, 100, 'draw'); x.tick(0);
            x.scene.dispose(); const before = x.draws(); await moving;
            assert.equal(x.root.querySelectorAll('.CardSceneLayer').length, 0);
            assert.equal(x.draws(), before); assert.equal(x.finished(), 0); assert.equal(x.pendingFrames(), 0);
            assert.equal(x.scene.model, null);
        });

        await t.test('cancel直後に始めた移動を旧移動のfinallyで中断しない', async t => {
            const x = await setup(t), next = structuredClone(x.state);
            next.hand.push(next.deck.shift()); const old = x.scene.move(next, 100, 'old'); x.tick(0);
            x.scene.cancel();
            const current = x.scene.move(x.state, 100, 'new');
            await old;
            assert.equal(x.scene.model.motion?.owner, 'new');
            x.tick(0); x.tick(100); await current;
            assert.equal(x.scene.counts.deck, 1); assert.equal(x.finished(), 1);
        });
    },
});
