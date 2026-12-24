import { bindText } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardName } from '../cardNames.js';
import { createGameSession } from './session.js';
import { mountRerollControl } from './rerollControl.js';
import { mountEndDayControl } from './endDayControl.js';
import { createDayStartFlow } from './dayStartFlow.js';
import { isDiceEffectSelection, canSelectEffectDie, canConfirmDiceEffect } from './diceEffectSelection.js';
import { matchingDice } from './goals.js';
import { endDayAttention } from './endDayAttention.js';
import { releasePaintingIcons } from '../cardIcons.js';
import { Card } from './Card.js';
import { createGameCardActions } from './gameCardActions.js';
import { cardActionButton } from './cardActions.js';
import { showCardDetail } from './cardDetail.js';
import { createEffectNotices } from './effectNotices.js';
import { cardLocations } from './cardLocations.js';
import './view.css';

const el = (tag, text, className) => { const node = document.createElement(tag); if (tag === 'button') node.tabIndex = -1; if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; };
function button(text, action, disabled = false) {
    const node = el('button', text, 'Button texture-raised texture-bordered'); node.type = 'button'; node.disabled = disabled;
    node.addEventListener('click', action); return node;
}
export function mountGame(root, settings, presentation, onFinished = null, { onEnding } = {}) {
    if (!presentation) throw new TypeError('mountGame requires a presentation');
    const session = createGameSession(settings, {
        manualRolls: true, manualDayStart: true, manualRecycle: true, manualDayEnd: true,
        onEnding: state => { ending = true; inspection?.close(); onEnding?.(state); },
    });
    const game = session.game;
    presentation.initialize(game.definitions, game.state);
    let disposed = false;
    let ending = false, finished = false;
    let selected = new Set();
    let moving = false;
    let animationError = '';
    const dayStart = createDayStartFlow({
        state: game.state,
        present: async (initial, change, signal) => {
            moving = true; render();
            await presentation.startDay(initial, () => { change(); render(); }, signal);
            if (!signal.aborted) { moving = false; render(); }
        },
        advance: () => session.dispatch(() => game.nextDay()),
        begin: () => act(() => game.beginDay()),
    });
    const scroll = el('div', undefined, 'GameBoard');
    root.append(scroll);
    const scope = root;
    let inspection;
    const notices = createEffectNotices(root);
    const cardActions = createGameCardActions({ game, blocked: () => disposed || moving,
        selection: () => [...selected], act });
    const rerollControl = mountRerollControl(root, game, () => disposed || moving,
        id => act(() => game.reroll(id)));
    const endDayControl = mountEndDayControl(root, game, () => disposed || moving || ending,
        () => act(() => game.endDay()));
    function searchGoal(event) {
        const icon = event.target.closest?.('[data-goal-condition]');
        if (!icon || ending) return;
        event.preventDefault();
        presentation.searchFaces(JSON.parse(icon.dataset.goalCondition));
    }
    root.addEventListener('click', searchGoal, true);
    function setActionLock(locked) {
        for (const node of scope.querySelectorAll('[data-game-action]')) {
            if (locked && !node.disabled) {
                node.dataset.transferLocked = '';
                node.disabled = true;
            } else if (!locked && 'transferLocked' in node.dataset) {
                delete node.dataset.transferLocked;
                node.disabled = false;
            }
        }
    }
    function act(action, animation = null) {
        if (disposed || moving || ending) return;
        presentation.beginAction(animation, game.state, game.definitions);
        session.dispatch(action);
        selected = new Set();
        moving = presentation.hasAnimation(game.state, game.deckEvents);
        render();
        if (!moving) return;
        const resume = action => {
            if (disposed) return [];
            session.dispatch(action); return game.deckEvents;
        };
        presentation.animate(game.state, render,
            () => resume(() => game.completeAchievement()),
            id => resume(() => game.completeRecycle(id)),
            request => resume(() => game.completeDayEndRequest(request))).catch(async error => {
            if (disposed) return;
            if (game.state.achievement) session.dispatch(() => game.completeAchievement());
            while (game.state.dayEndRequest && game.state.dayEndRequest.kind !== 'cleanup') {
                session.dispatch(() => game.completeDayEndRequest(game.state.dayEndRequest));
            }
            while (game.state.recycleRequest) session.dispatch(() => game.completeRecycle(game.state.recycleRequest.id));
            presentation.cancelEffects();
            try {
                if (!disposed) await presentation.recover(game.state, render);
            } finally {
                if (!disposed && game.state.dayEndRequest?.kind === 'cleanup') {
                    session.dispatch(() => game.completeDayEndRequest(game.state.dayEndRequest));
                }
            }
            if (disposed) return;
            console.error(error);
            animationError = 'animationFailed';
        }).finally(() => {
            if (disposed) return;
            moving = false; render();
            void dayStart.start();
        });
    }
    function gameButton(text, action, disabled) {
        const node = button(text, action, disabled);
        node.dataset.gameAction = '';
        return node;
    }
    function cardView(card, area, detail = false, selectedStep) {
        const node = el('div', undefined, 'GameCardSlot');
        const actions = el('div', undefined, 'GameCardActions');
        node.dataset.cardId = card.id;
        if (detail) {
            const component = new Card(card.id);
            component.setPresentation(area, { x: 0, y: 0, angle: 0 });
            component.setFace(game.definitions[card.id], card.step, selectedStep ?? card.step, () => {});
            node.append(component.element);
        }
        node.append(actions);
        return node;
    }
    function openCardDetail(card, area, source) {
        inspection?.close();
        inspection = showCardDetail({ root, label: () => cardName(card.id),
            createDetail: step => cardView(card, area, true, step), source, actions: () => cardActions.forCard(card.id),
            onClose() {} });
    }
    function cardArea(section, key) {
        const area = el('div', undefined, 'GameCardArea');
        area.dataset.pane = key;
        const content = el('div', undefined, 'GameCardAreaContent');
        if (key === 'hand') content.classList.add('GameHandCards');
        area.append(content);
        section.append(area);
        return content;
    }
    function section(title, parent = scroll, className = '') {
        const node = el('section', undefined, `GameSection ${className}`); node.append(el('h2', title)); parent.append(node); return node;
    }
    function render() {
        if (disposed) return;
        if (finished) return;
        if (onFinished && !moving && game.state.phase === 'finished') {
            finished = true;
            onFinished(game.result());
            return;
        }
        inspection?.close();
        notices.sync(game.state, moving);
        // Controls are handed to the formal area's presentation while detached.
        scroll.remove();
        releasePaintingIcons(scroll);
        presentation.clear();
        scroll.replaceChildren(); const s = game.state;
        if (animationError) {
            const notice = el('p', undefined, 'GameAnimationNotice'); bindText(notice, () => gameText(animationError)); notice.setAttribute('role', 'status'); scroll.append(notice);
        }
        const canPlay = s.phase === 'play' && !s.pending && !s.achievement && !s.rollRequest && !s.recycleRequest;
        const unusedDice = s.dice.filter(die => !die.used);
        const canChangeAll = () => {
            const selectedCount = unusedDice.filter(die => selected.has(die.id)).length;
            return canPlay && !moving && s.rerolls > 0 && unusedDice.length > 0 &&
                (selectedCount === 0 || selectedCount === unusedDice.length);
        };
        const diceEffectRequest = isDiceEffectSelection(s.pending) ? s.pending : null;
        const canConfirmEffect = () => !disposed && !moving && !s.rollRequest && s.pending === diceEffectRequest &&
            canConfirmDiceEffect(diceEffectRequest, selected, s.dice);
        const selectingReturn = Boolean(s.pending?.kind === 'handReturn');
        const selectingStep = s.pending?.kind === 'cards' && s.pending.effectType === 'changeCardStep';
        const achieveButtons = [];
        const updateAchievements = () => {
            for (const { card, node } of achieveButtons) node.updateCardAction(cardActions.forCard(card.id)[0]);
            inspection?.refresh();
        };
        const cardZones = [['field', 'field'], ['hand', 'hand']];
        for (const [key, label] of cardZones) {
            const zone = section('', scroll, `GameCardsPane ${key}`);
            bindText(zone.querySelector('h2'), () => gameText('cardCount', { label: gameText(label), count: s[key].length }));
            const list = cardArea(zone, key);
            const visibleCards = key === 'field' ? presentation.field(s) : presentation.hand(s);
            for (const card of visibleCards) {
                const node = cardView(card, key);
                const match = !s.rollRequest && (key === 'hand' || key === 'field') && card.step < 3 ? matchingDice(game.step(card).goals, s.dice) : null;
                presentation.setAchievable(card.id, !!match);
                if (key === 'hand') {
                    const definition = cardActions.forCard(card.id).find(action => action.id === (selectingStep ? 'applyStep' : selectingReturn ? 'return' : 'play'));
                    if (definition) {
                        const action = cardActionButton(definition);
                        if (selectingReturn) {
                            action.dataset.handReturn = card.id;
                            action.classList.toggle('state-attention', !action.disabled);
                        }
                        if (selectingStep) {
                            action.dataset.handStep = card.id;
                            action.classList.toggle('state-attention', !action.disabled);
                        }
                        node.querySelector('.GameCardActions').prepend(action);
                    }
                }
                if (key === 'field') {
                    const definition = cardActions.forCard(card.id).find(action => action.id === 'achieve');
                    if (definition) {
                        const action = cardActionButton(definition);
                        achieveButtons.push({ card, node: action }); node.querySelector('.GameCardActions').prepend(action);
                    }
                }
                list.append(node);
            }
        }
        const stocks = section('', scroll, 'GameStockPane');
        bindText(stocks.querySelector('h2'), () => gameText('stock'));
        const stockList = cardArea(stocks, 'stock');
        const stockState = presentation.stock(s);
        for (const grade of ['A', 'B', 'C']) {
            const cards = stockState.stocks[grade];
            const node = el('div');
            node.dataset.stockGrade = grade;
            node.append(bindText(el('h3'), () => gameText('gradeCount', { grade, count: cards.length })));
            stockList.append(node);
        }
        if (['play', 'awaitingStart', 'start', 'end', 'betweenDays'].includes(s.phase)) {
            const endDay = gameButton(gameText('endDay'),
                () => endDayControl.request(), !canPlay);
            bindText(endDay, () => gameText('endDay'));
            endDay.dataset.gameEndDay = '';
            endDay.classList.toggle('state-attention', endDayAttention(game, moving));
            scroll.append(endDay);
        }
        updateAchievements();
        const selectingStock = Boolean(s.pending?.kind === 'stock');
        const selectingCandidates = Boolean(s.pending?.kind === 'candidates');
        presentation.present(scroll, s, {
            waiting: moving,
            inspectCard(id, source) {
                const all = [...s.hand, ...s.field, ...s.discard, ...s.deck, ...s.shipped, ...Object.values(s.stocks).flat()];
                const card = all.find(item => item.id === id);
                const area = cardLocations(s).get(id);
                openCardDetail(card, area, source);
            },
            candidateRequest: selectingCandidates ? s.pending : null,
            acquireCandidate: (request, id) => {
                if (!disposed && !moving && game.state.pending === request) act(() => game.choose([id]));
            },
            selectedDice: [...selected],
            stockSelection: selectingStock && !moving,
            handReturnSelection: selectingReturn && !moving,
            cardActions: id => cardActions.forCard(id),
            diceEffectSelection: diceEffectRequest,
            canConfirmDiceEffect: canConfirmEffect,
            confirmDiceEffect: () => { if (canConfirmEffect()) act(() => game.choose([...selected])); },
            canStartRoll: () => !disposed && !moving && s.rollRequest?.status === 'ready',
            canChangeAll,
            canChangeOne: () => canPlay && !moving && s.rerolls > 0 && selected.size === 1 && s.dice.some(die => selected.has(die.id) && !die.used),
            changeAll: () => rerollControl.request(),
            changeOne: () => { if (selected.size === 1) rerollControl.request([...selected][0]); },
            toggleDie: id => {
                const die = s.dice.find(die => die.id === id);
                const allowed = canPlay || (s.pending === diceEffectRequest && canSelectEffectDie(diceEffectRequest, die));
                if (!disposed && !moving && allowed && die && !die.used && Number.isInteger(die.current)) {
                    if (selected.has(id)) selected.delete(id); else selected.add(id);
                    updateAchievements();
                }
                return [...selected];
            },
            beginRoll: id => act(() => game.beginRoll(id)),
            completeRoll: (id, results) => { if (!disposed) act(() => game.completeRoll(id, results)); },
        });
        root.append(scroll);
        if (moving) setActionLock(true);
    }
    function dispose() {
        if (disposed) return;
        disposed = true;
        inspection?.close();
        rerollControl.dispose();
        endDayControl.dispose();
        dayStart.dispose();
        notices.dispose();
        root.removeEventListener('click', searchGoal, true);
        presentation.cancelEffects();
        releasePaintingIcons(scope);
        presentation.clear();
        scroll.remove();
        presentation.reset?.();
    }
    render();
    void dayStart.start();
    return { session, dispose };
}
