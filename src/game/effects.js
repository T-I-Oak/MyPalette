import { COLORS, MATERIALS, SPECIAL_FACE_EFFECTS } from '../effectCatalog.js';
import { currentFace, normalCandidates, specifiedFaces } from './dice.js';

export function specialEffects(dice) {
    const order = { changeFame: 0, gainRerolls: 1, drawCards: 2, gainNormalDice: 3, gainColorDice: 3, gainMaterialDice: 3 };
    return dice.filter(die => !die.used && currentFace(die).special)
        .map(die => ({ ...SPECIAL_FACE_EFFECTS[currentFace(die).special] }))
        .sort((a, b) => order[a.type] - order[b.type]);
}
const isDiceAcquisition = effect => ['gainNormalDice', 'gainColorDice', 'gainMaterialDice'].includes(effect.type);

function* select(game, kind, title, options, min = 1, max = min, effectType = null, metadata = {}) {
    if (!options.length) { game.log(`${title}：対象なし`); return []; }
    const ids = yield { kind, title, options, min: Math.min(min, options.length), max: Math.min(max, options.length),
        ...(effectType ? { effectType } : {}), ...metadata };
    return ids;
}
export function* acquire(game, effect, additional = []) {
    const requested = [effect, ...additional], gained = [], acquisition = {};
    const choices = requested.filter(item => item.type === 'gainNormalDice');
    const effects = [...requested.filter(item => item.type !== 'gainNormalDice'), ...choices];
    const acquisitionCount = choices.reduce((count,item) => count + item.count, 0);
    let acquisitionIndex = 0;
    for (const item of effects) {
        game.log(`効果：${game.effectLabel(item)}`);
        const effectDice = [];
        for (let i = 0; i < item.count; i++) {
            if (item.type === 'gainNormalDice') {
                const candidates = normalCandidates(game.random);
                acquisitionIndex++;
                const [id] = yield* select(game, 'candidates', `通常ダイス獲得 ${acquisitionIndex}/${acquisitionCount}`,
                    candidates.map((faces,index) => ({id:String(index),faces,lifetime:item.lifetime})),
                    1, 1, null, {acquisition,acquisitionIndex,acquisitionCount});
                const die = addDie(candidates[Number(id)], item.lifetime);
                effectDice.push(die);
                game.onCandidateAcquired?.(die.id);
            } else effectDice.push(addDie(specifiedFaces(item), item.lifetime));
        }
        game.log(`ダイス獲得：${effectDice.map(die => die.id).join('、')}（${item.lifetime === 'temporary' ? '一時' : '永続'}）`);
    }
    if (game.state.phase !== 'start') yield* game.rollDice(gained, 'acquire');
    function addDie(faces, lifetime) {
        const die = game.makeDie(faces, lifetime);
        die.current = null;
        game.state.dice.push(die); gained.push(die);
        return die;
    }
}
export function* stockCards(game, count, destination = 'discard') {
    for (let i = 0; i < count; i++) {
        const options = Object.values(game.state.public).filter(Boolean).map(id => ({ id }));
        if (!options.length) { game.log('ストック取得：公開カードなし'); return; }
        const [id] = yield* select(game, 'stock', `公開カードを取得 ${i + 1}/${count}`, options);
        const grade = id[0];
        const card = game.state.stocks[grade].shift();
        game.state.public[grade] = game.state.stocks[grade][0]?.id ?? null;
        game.state[destination].push(card);
        game.journal.request(game.state.day, card);
        game.log(`${id}を${destination === 'hand' ? '手札' : '捨て札'}へ取得`);
    }
}
export function* resolveEffects(game, effects, noticeId) {
    const s = game.state;
    const acquisitions = effects.filter(isDiceAcquisition);
    let acquired = false;
    for (const effect of effects) {
        if (isDiceAcquisition(effect)) {
            if (!acquired) {
                acquired = true;
                yield* acquire(game, acquisitions[0], acquisitions.slice(1));
            }
            continue;
        }
        game.log(`効果：${game.effectLabel(effect)}`);
        if (effect.type === 'changeFame') s.fame += effect.amount;
        else if (effect.type === 'refreshDice') {
            for (const die of s.dice) die.used = false;
        }
        else if (effect.type === 'gainRerolls') s.rerolls += effect.count;
        else if (effect.type === 'drawCards') yield* game.drawCards(effect.count);
        else if (effect.type === 'gainStockCards') yield* stockCards(game, effect.count);
        else if (effect.type === 'activateSpecialFaces') yield* game.effects(specialEffects(s.dice), 'special', noticeId);
        else if (effect.type === 'changeCardStep') {
            const [id] = yield* select(game, 'cards', `手札をステップ${effect.step}へ変更`, s.hand.map(c => ({ id: c.id })),
                1, 1, effect.type, { effect: { ...effect } });
            if (id) {
                const card = s.hand.find(c => c.id === id);
                const fromStep = card.step;
                card.step = effect.step;
                game.journal.progress(s.day, card, fromStep);
            }
        } else if (effect.type === 'exchangeCards') {
            for (let i = 0; i < effect.count; i++) {
                const [id] = yield* select(game, 'handReturn', `ストックへ戻す手札 ${i + 1}/${effect.count}`, s.hand.map(c => ({ id: c.id })));
                if (!id) break;
                const card = s.hand.splice(s.hand.findIndex(c => c.id === id), 1)[0];
                game.journal.decline(s.day, card);
                card.step = 0; s.stocks[id[0]].push(card);
                if (!s.public[id[0]]) s.public[id[0]] = s.stocks[id[0]][0].id;
                game.log(`${id}をステップ0でストックへ返却`);
                yield* stockCards(game, 1, 'hand');
            }
        } else {
            const useDice = effect.type === 'useDie';
            const options = s.dice.filter(die => !die.used && Number.isInteger(die.current) && die.faces[die.current]).map(die => ({ id: die.id }));
            const count = useDice ? effect.count : 1;
            const max = effect.type === 'reroll' ? options.length : count;
            const ids = yield* select(game, 'dice', game.effectLabel(effect), options, count, max, effect.type, { effect: { ...effect } });
            if (useDice) for (const die of s.dice.filter(die => ids.includes(die.id))) die.used = true;
            else if (effect.type === 'reroll') yield* game.rollDice(s.dice.filter(die => ids.includes(die.id)), 'effect');
            else for (const die of s.dice.filter(die => ids.includes(die.id))) {
                const face = currentFace(die);
                if (effect.type === 'changeSpecialFace') die.faces[die.current] = { special: effect.face };
                else if (effect.type === 'changeColor') die.faces[die.current] = {
                    color: effect.color, material: face.special ? MATERIALS[Math.floor(game.random() * 3)] : face.material,
                };
                else if (effect.type === 'changeMaterial') die.faces[die.current] = {
                    color: face.special ? COLORS[Math.floor(game.random() * 6)] : face.color, material: effect.material,
                };
                else throw new Error(`未対応の効果：${effect.type}`);
            }
            game.log(`対象：${ids.join('、') || 'なし'}`);
        }
    }
}
