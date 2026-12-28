import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { japaneseCardName } = await import("../../src/cardNames.js");

        const { Game } = await import("../../src/game/engine.js");

        const { COLORS, MATERIALS } = await import("../../src/effectCatalog.js");

        const { initialFaces, normalCandidates, specifiedFaces } = await import("../../src/game/dice.js");

        const { satisfiesSelection } = await import("../../src/game/goals.js");

        const settings = JSON.parse(readFileSync(new URL('../../public/data/cards.json', import.meta.url), 'utf8'));
        const createGame = () => new Game(settings, () => .4);

        await t.test('1.2 画材3種・色6種の18パターンから6面のダイスを構成する', () => {
            assert.deepEqual(MATERIALS, ['brush', 'pastel', 'airbrush']);
            assert.deepEqual(COLORS, ['orange', 'yellow', 'green', 'blue', 'purple', 'red']);
            const patterns = new Set(COLORS.flatMap(color => MATERIALS.map(material => `${color}/${material}`)));
            for (const random of [() => 0, () => .37, () => .999]) {
                const faces = [...initialFaces(random), ...normalCandidates(random),
                    ...['red_green', 'orange_blue', 'yellow_purple'].map(colors => specifiedFaces({ type: 'gainColorDice', colors })),
                    ...MATERIALS.map(material => specifiedFaces({ type: 'gainMaterialDice', material }))];
                for (const die of faces) {
                    assert.equal(die.length, 6);
                    assert.equal(new Set(die.map(f => `${f.color}/${f.material}`)).size, 6);
                    assert.ok(die.every(f => patterns.has(`${f.color}/${f.material}`)));
                }
            }
        });

        for (const lifetime of ['permanent', 'temporary']) {
            await t.test(`1.2 ${lifetime}: 消費は所持を維持し再使用不可、破棄は翌日も復帰しない`, () => {
                const game = createGame(), s = game.state;
                const die = game.makeDie(Array.from({ length: 6 }, () => ({ color: 'red', material: 'brush' })), lifetime);
                s.dice.push(die);
                const card = s.hand.shift(); s.field.push(card);
                game.step(card).goals = [{ color: 'red', material: 'brush' }];
                game.step(card).achievementEffects = [];
                assert.ok(satisfiesSelection(game.step(card).goals, s.dice, [die.id]));
                game.achieve(card.id, [die.id]);
                assert.equal(die.used, true);
                assert.ok(s.dice.includes(die));
                assert.equal(satisfiesSelection([{ color: 'red', material: 'brush' }], s.dice, [die.id]), false);
                s.dice.forEach(d => { d.used = true; });
                game.endDay();
                assert.equal(s.dice.includes(die), lifetime === 'permanent');
                game.nextDay();
                assert.equal(s.dice.includes(die), lifetime === 'permanent');
                if (lifetime === 'permanent') assert.equal(die.used, false);
            });
            await t.test(`1.2 ${lifetime}: 未使用通常面をチラシ制作に使い、途中進捗と完成枚数を保持する`, () => {
                const game = createGame(), s = game.state;
                s.dice.forEach(d => { d.used = true; });
                const die = game.makeDie(Array.from({ length: 6 }, () => ({ color: 'blue', material: 'pastel' })), lifetime);
                s.dice.push(die); game.endDay();
                assert.equal(die.used, true); assert.equal(s.progress, 1); assert.equal(s.flyers, 0);
                game.nextDay();
                assert.equal(s.progress, 1);
                s.dice.forEach((d, i) => { d.used = i !== 0; });
                game.endDay();
                assert.equal(s.progress, 0); assert.equal(s.flyers, 1);
                game.nextDay(); assert.equal(s.flyers, 1);
            });
        }

        await t.test('1.2 面の変更は永続ダイスが存在する限り保持し、特殊面は通常目標・チラシに使わない', () => {
            const game = createGame(), s = game.state, die = s.dice[0], index = die.current;
            game.run(game.effects([{ type: 'changeColor', color: 'purple' }])); game.choose([die.id]);
            assert.equal(die.faces[index].color, 'purple');
            game.run(game.effects([{ type: 'changeMaterial', material: 'airbrush' }])); game.choose([die.id]);
            assert.deepEqual(die.faces[index], { color: 'purple', material: 'airbrush' });
            game.run(game.effects([{ type: 'changeSpecialFace', face: 'fame1' }])); game.choose([die.id]);
            assert.deepEqual(die.faces[index], { special: 'fame1' });
            assert.equal(satisfiesSelection([{ color: null, material: 'airbrush' }], s.dice, [die.id]), false);
            s.dice.slice(1).forEach(d => { d.used = true; });
            const fame = s.fame;
            game.endDay();
            assert.equal(die.used, true); assert.equal(s.fame, fame + 1); assert.equal(s.progress, 0);
            game.nextDay();
            assert.deepEqual(die.faces[index], { special: 'fame1' });
            assert.equal(die.faces.length, 6);
        });

        await t.test('1.2 絵画45枚、各グレード15枚、開始時Step0とステップ別カード情報', () => {
            const game = createGame(), s = game.state;
            const cards = [...s.deck, ...s.hand, ...s.field, ...s.discard, ...s.shipped, ...Object.values(s.stocks).flat()];
            assert.equal(cards.length, 45); assert.equal(new Set(cards.map(c => c.id)).size, 45);
            for (const grade of ['A', 'B', 'C']) assert.equal(cards.filter(c => c.id[0] === grade).length, 15);
            for (const card of cards) {
                assert.equal(card.step, 0);
                const definition = game.definitions[card.id];
                assert.ok(japaneseCardName(card.id).length > 0);
                // Step 3 is the completed shipment; only playable Steps 0–2 have effects.
                assert.equal(definition.steps.length, 3);
                for (const step of [0, 1, 2]) {
                    assert.equal(game.step({ id: card.id, step }), definition.steps[step]);
                    assert.ok(Array.isArray(definition.steps[step].playEffects));
                    assert.ok(Array.isArray(definition.steps[step].achievementEffects));
                }
            }
        });

        await t.test('1.2 Step0→1→2→3へ達成し、完成作品は出荷済みに置く', () => {
            const game = createGame(), s = game.state, card = s.hand.shift(), die = s.dice[0];
            for (const step of [0, 1, 2]) {
                if (step) s.discard.splice(s.discard.indexOf(card), 1);
                s.field.push(card); die.used = false;
                game.step(card).goals = [{ color: die.faces[die.current].color, material: null }];
                game.step(card).achievementEffects = [];
                game.achieve(card.id, [die.id]);
                assert.equal(card.step, step + 1);
                assert.equal(s.discard.includes(card), step < 2);
                assert.equal(s.shipped.includes(card), step === 2);
            }
        });
    },
});
