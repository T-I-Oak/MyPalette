import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installDom } from '../../helpers/dom.js';
import { loadOrchestrator } from '../../helpers/loadOrchestrator.js';
import { createSpecialNoticeCases } from '../../../scripts/lib/specialNoticesReviewFixture.js';
import { Game } from '../../../src/game/engine.js';
import { createEffectNoticeGroups } from '../../../src/game/effectNoticeGroups.js';
import { createEffectNoticeQueue } from '../../../src/game/effectNoticeQueue.js';
import { specialNoticeEffects } from '../../../src/game/specialNoticeEffects.js';
import { effectDescriptionParts, effectDescriptionResources } from '../../../src/game/effectDescriptions.js';
import { EFFECTS, SPECIAL_FACES, SPECIAL_FACE_EFFECTS, COLORS, COLOR_PAIRS, MATERIALS, displayLabel } from '../../../src/effectCatalog.js';

const settings = JSON.parse(readFileSync(new URL('../../../public/data/cards.json', import.meta.url)));
test('special notices combine repeated effects while preserving settings and original game effects', () => {
    const effects = ['fame1', 'fame1', 'draw1', 'draw1', 'temporaryRedGreen1', 'temporaryRedGreen1', 'temporaryOrangeBlue1', 'temporaryBrush1', 'temporaryPastel1']
        .map(face => ({ ...SPECIAL_FACE_EFFECTS[face] }));
    const original = structuredClone(effects);
    const grouped = specialNoticeEffects(effects);
    assert.equal(grouped.length, 6);
    assert.deepEqual(grouped[0], { type: 'changeFame', amount: 2 });
    assert.deepEqual(grouped[1], { type: 'drawCards', count: 2 });
    assert.equal(grouped[2].count, 2); assert.equal(grouped[2].colors, 'red_green');
    assert.equal(grouped[3].colors, 'orange_blue');
    assert.equal(grouped[4].material, 'brush'); assert.equal(grouped[5].material, 'pastel');
    assert.deepEqual(effects, original);
    assert.deepEqual(specialNoticeEffects([]), []);
});
test('new notices immediately retire the previous toast and stale timers cannot hide the replacement', () => {
    const shown = [], hidden = [], timers = new Map(); let sequence = 0;
    const queue = createEffectNoticeQueue({ show: event => shown.push(event.id), hide: event => hidden.push(event.id),
        schedule(callback, ms) { assert.equal(ms, 3000); timers.set(++sequence, callback); return sequence; },
        cancel: id => timers.delete(id) });
    queue.enqueue([{ id: 1 }]); const stale = timers.get(1);
    queue.enqueue([{ id: 2 }]);
    assert.deepEqual(shown, [1, 2]); assert.deepEqual(hidden, [1]); assert.equal(timers.size, 1);
    stale(); assert.deepEqual(hidden, [1]);
    queue.dispose(); queue.dispose();
    assert.deepEqual(hidden, [1, 2]); assert.equal(timers.size, 0); assert.equal(queue.busy, false);
    queue.enqueue([{ id: 3 }]); assert.deepEqual(shown, [1, 2]);
});

test('a batch retains event order and animation pauses only new displays', () => {
    const shown = [], hidden = [], timers = new Map(); let sequence = 0;
    const queue = createEffectNoticeQueue({ show: event => shown.push(event.id), hide: event => hidden.push(event.id),
        schedule(callback) { timers.set(++sequence, callback); return sequence; }, cancel: id => timers.delete(id) });
    queue.pause(true); queue.enqueue([{ id: 1 }, { id: 2 }]);
    assert.deepEqual(shown, []);
    queue.pause(false); assert.deepEqual(shown, [1]);
    queue.pause(true); queue.enqueue([{ id: 3 }]);
    const callback = timers.get(1); timers.delete(1); callback();
    assert.deepEqual(hidden, [1]); assert.deepEqual(shown, [1]);
    queue.pause(false); assert.deepEqual(shown, [1, 2]);
    const next = timers.get(2); timers.delete(2); next();
    assert.deepEqual(shown, [1, 2, 3]); queue.dispose();
});

test('all effect descriptions support both languages, omit quantities and reuse special face definitions', () => {
    for (const language of ['ja', 'en']) {
        const resources = Object.fromEntries(Object.entries(effectDescriptionResources).map(([key, value]) => [key, value['lang-store'][language]]));
        for (const definition of EFFECTS) {
            const effect = Object.fromEntries([['type', definition.type], ...definition.fields.map(field => [field.name, field.options ? field.options[0] : 29])]);
            const parts = effectDescriptionParts(effect, resources, String);
            assert.ok(parts.length); assert.ok(!parts.join('').includes('29'));
        }
        for (const face of SPECIAL_FACES) {
            const parts = effectDescriptionParts({ type: 'changeSpecialFace', face }, resources, String);
            const embedded = parts.find(part => typeof part !== 'string').effect;
            assert.deepEqual(embedded, SPECIAL_FACE_EFFECTS[face]);
            assert.ok(effectDescriptionParts(embedded, resources, String).length);
        }
        assert.notDeepEqual(effectDescriptionParts({ type: 'changeFame', amount: 2 }, resources, String),
            effectDescriptionParts({ type: 'changeFame', amount: -2 }, resources, String));
    }
});

test('structured notices group root effects, include nested special activation and notify reservations only once', () => {
    const game = new Game(settings, () => .23), s = game.state;
    s.dice[0].faces[s.dice[0].current] = { special: 'fame1' };
    const effects = [{ type: 'changeFame', amount: 2 }, { type: 'activateSpecialFaces' }];
    game.run(game.effects(effects, 'play'));
    assert.deepEqual(s.effectNotices.map(event => event.timing), ['play', 'special']);
    assert.deepEqual(s.effectNotices[0].effects, effects);
    assert.deepEqual(s.effectNotices[1].effects, [{ type: 'changeFame', amount: 1 }]);
    effects[0].amount = 100; assert.equal(s.effectNotices[0].effects[0].amount, 2);
    assert.deepEqual(s.effectNotices.map(event => event.id), [1, 2]);
    s.effectNotices.splice(0); game.endDay();
    assert.equal(s.effectNotices.length, 1); assert.equal(s.effectNotices[0].timing, 'special');
    s.effectNotices.splice(0); game.nextDay(); assert.equal(s.effectNotices.length, 0);
});

test('approved Japanese wording covers every lifetime, pair, material, color and step without quantities', () => {
    const text = Object.fromEntries(Object.entries(effectDescriptionResources).map(([key, value]) => [key, value['lang-store'].ja]));
    const describe = effect => effectDescriptionParts(effect, text, displayLabel).join('');
    for (const lifetime of ['permanent', 'temporary']) {
        assert.equal(describe({ type: 'gainNormalDice', lifetime, count: 9 }), `${displayLabel(lifetime)}ダイスを3個の候補から選んで獲得する。`);
        for (const colors of COLOR_PAIRS) assert.equal(describe({ type: 'gainColorDice', colors, lifetime, count: 9 }), `${displayLabel(colors)}の${displayLabel(lifetime)}ダイスを獲得する。`);
        for (const material of MATERIALS) assert.equal(describe({ type: 'gainMaterialDice', material, lifetime, count: 9 }), `${displayLabel(material)}の${displayLabel(lifetime)}ダイスを獲得する。`);
    }
    for (const color of COLORS) assert.equal(describe({ type: 'changeColor', color }), `未使用ダイスを選択し、現在の面の色を${displayLabel(color)}に変更する。`);
    for (const material of MATERIALS) assert.equal(describe({ type: 'changeMaterial', material }), `未使用ダイスを選択し、現在の面の画材を${displayLabel(material)}に変更する。`);
    for (const step of [0, 1, 2]) assert.equal(describe({ type: 'changeCardStep', step }), `手札のカードを選択し、ステップを${step}に変更する。`);
});

test('no-target effects still notify their original group and finish without an extra choice', () => {
    const game = new Game(settings, () => .23), s = game.state;
    s.dice.forEach(die => { die.used = true; });
    const effects = [{ type: 'reroll' }, { type: 'useDie', count: 8 }];
    game.run(game.effects(effects, 'reward'));
    assert.equal(game.task, null); assert.equal(s.pending, null); assert.equal(s.dice.length, 3);
    assert.equal(s.effectNotices.length, 1); assert.deepEqual(s.effectNotices[0].effects, effects);
});


test('renderer consumes events once and releases only the expired toast, then all resources on disposal', async t => {
    const { root, document } = installDom(t), released = [];
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.mock.method(globalThis, 'matchMedia', () => ({ matches: true }));
    const { createEffectNotices } = await loadOrchestrator(t, new URL('../../../src/game/effectNotices.js', import.meta.url), {
        '../cardIcons.js': {
            effectBody: () => document.createElement('div'), releasePaintingIcons: node => released.push(node),
        },
        './paintingBlock.js': { paintingBlock: (_kind, body) => { const node = document.createElement('div'); node.append(body); return node; } },
        './cardMessages.js': { cardMessages: () => ({ effectNoticeTitle: '獲得効果', play: '着手時' }) },
    });
    root.ownerDocument = document;
    const notices = createEffectNotices(root);
    t.after(() => notices.dispose());
    const state = { effectNotices: [{ id: 1, timing: 'play', effects: [] }] };
    notices.sync(state, false); assert.equal(state.effectNotices.length, 0);
    const first = document.body.querySelector('.EffectNoticeGroup');
    t.mock.timers.tick(1000);
    state.effectNotices.push({ id: 2, timing: 'play', effects: [] });
    notices.sync(state, false); notices.sync(state, false);
    root.replaceChildren();
    assert.deepEqual(released, [first]);
    assert.equal(document.body.querySelectorAll('.EffectNotice').length, 1);
    const second = document.body.querySelector('.EffectNoticeGroup');
    t.mock.timers.tick(2000);
    assert.deepEqual(released, [first]);
    notices.dispose(); const groups = [first, second]; assert.deepEqual(released, groups);
    assert.equal(document.body.querySelector('.EffectNoticeLayer'), null);
    t.mock.timers.tick(5000); assert.deepEqual(released, groups);
    const next = createEffectNotices(root); next.sync({ effectNotices: [] }, false);
    assert.equal(document.body.querySelectorAll('.EffectNotice').length, 0);
    next.dispose();
});


test('immediate special application is one two-container toast; day-end specials remain standalone', () => {
    const game = new Game(settings, () => .23), s = game.state, collector = createEffectNoticeGroups();
    s.dice[0].faces[s.dice[0].current] = { special: 'fame1' };
    game.run(game.effects([{ type: 'activateSpecialFaces' }], 'play'));
    const events = structuredClone(s.effectNotices);
    const groups = collector.collect(s.effectNotices.splice(0));
    assert.equal(groups.length, 1); assert.equal(groups[0].timing, 'play');
    assert.equal(groups[0].children.length, 1);
    assert.deepEqual(groups[0].children[0].effects, [{ type: 'changeFame', amount: 1 }]);
    assert.deepEqual(events[1].parentId, events[0].id);
    assert.equal(s.fame, 1);
    game.endDay(); const dayEnd = collector.collect(s.effectNotices.splice(0));
    assert.equal(dayEnd.length, 1); assert.equal(dayEnd[0].timing, 'special');
    assert.deepEqual(dayEnd[0].children, []);
});

test('grouping handles choices before immediate application, empty targets and repeated activations', () => {
    const game = new Game(settings, () => .23), collector = createEffectNoticeGroups(), s = game.state;
    game.run(game.effects([{ type: 'changeSpecialFace', face: 'fame1' }, { type: 'activateSpecialFaces' }], 'play'));
    assert.deepEqual(collector.collect(s.effectNotices.splice(0)), []);
    game.choose([s.dice[0].id]);
    const groups = collector.collect(s.effectNotices.splice(0));
    assert.equal(groups.length, 1); assert.equal(groups[0].children[0].effects[0].amount, 1);
    s.dice.forEach(die => { die.used = true; });
    game.run(game.effects([{ type: 'activateSpecialFaces' }, { type: 'activateSpecialFaces' }], 'reward'));
    const empty = collector.collect(s.effectNotices.splice(0));
    assert.equal(empty.length, 1); assert.equal(empty[0].children.length, 2);
    assert.ok(empty[0].children.every(child => !child.effects.length));
    collector.dispose(); assert.deepEqual(collector.collect([]), []);
});


for (const timing of ['immediate', 'dayEnd']) {
    test(`all 90 special-face review cases agree with actual ${timing} notifications`, () => {
        const cases = createSpecialNoticeCases(); assert.equal(cases.length, 90);
        assert.equal(new Set(cases.map(c => c.id)).size, 90);
        for (const c of cases) {
            const game = new Game(settings, () => .23), s = game.state;
            s.effectNotices = [];
            s.dice = c.faces.map((face, i) => ({ id: `D${i + 1}`, lifetime: 'permanent', used: c.used.includes(i), current: 0,
                faces: Array.from({ length: 6 }, () => ({ special: face })) }));
            if (timing === 'immediate') game.run(game.effects([{ type: 'activateSpecialFaces' }], 'play'));
            else game.endDay();
            const original = structuredClone(s.effectNotices);
            const collector = createEffectNoticeGroups(), groups = collector.collect(s.effectNotices);
            const actual = groups.map(group => group.timing === 'special' ? specialNoticeEffects(group.effects)
                : group.children.flatMap(child => specialNoticeEffects(child.effects)));
            const expected = timing === 'immediate' ? [c.expected] : [c.expected.filter(e => e.type !== 'changeFame'),
                c.expected.filter(e => e.type === 'changeFame')].filter(e => e.length);
            assert.deepEqual(actual, expected, c.id);
            assert.deepEqual(s.effectNotices, original, `${c.id}: display must not alter game events`);
            assert.ok(groups.every(group => timing === 'immediate' ? group.timing === 'play' : !group.children.length), c.id);
            collector.dispose();
        }
    });
}
