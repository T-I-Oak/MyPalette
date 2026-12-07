import { gameText } from './gameMessages.js';
import { createCardActions } from './cardActions.js';
import { matchingDice, satisfiesSelection } from './goals.js';
import { cardMessages } from './cardMessages.js';

export function createGameCardActions({ game, blocked, selection, act }) {
    return createCardActions(id => {
        const text = cardMessages();
        const s = game.state, hand = s.hand.find(card => card.id === id), field = s.field.find(card => card.id === id);
        const canPlay = s.phase === 'play' && !s.pending && !s.achievement && !s.rollRequest && !s.recycleRequest;
        const available = !blocked() && s.phase !== 'finished';
        const pending = s.pending;
        const option = pending?.options.some(option => option.id === id);
        if (hand) {
            if (pending?.kind === 'cards' && pending.effectType === 'changeCardStep') return [{
                id: 'applyStep', label: text.applyEffect, readLabel: () => cardMessages().applyEffect, effect: pending.effect,
                description: `${id}: ${text.describeEffect(pending.effect)}`,
                readDescription: () => `${id}: ${cardMessages().describeEffect(pending.effect)}`,
                visible: true, enabled: available && option && !s.rollRequest && !s.achievement && !s.recycleRequest,
                context: pending, execute: () => act(() => game.choose([id])),
            }];
            if (pending?.kind === 'handReturn') return [{
                id: 'return', label: text.returnToStock, readLabel: () => cardMessages().returnToStock, visible: true, enabled: available && option, context: pending,
                execute: () => act(() => game.choose([id])),
            }];
            return [{ id: 'play', label: text.startPainting, readLabel: () => cardMessages().startPainting, visible: true, enabled: available && canPlay && s.hand.length >= 2,
                context: hand,
                execute: () => act(() => game.play(id), { kind: 'play', id }),
            }];
        }
        if (field) return [{
            id: 'achieve', label: gameText('achieve'), description: gameText('achieveDescription'),
            readLabel: () => gameText('achieve'), readDescription: () => gameText('achieveDescription'),
            context: JSON.stringify([field.step, selection()]),
            visible: canPlay && field.step < 3 && Boolean(matchingDice(game.step(field).goals, s.dice)),
            enabled: available && canPlay && field.step < 3 && satisfiesSelection(game.step(field).goals, s.dice, selection()),
            execute() {
                const diceIds = selection();
                act(() => {
                    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) game.beginAchievement(id, diceIds);
                    else game.achieve(id, diceIds);
                }, { kind: 'achieve', id, diceIds });
            },
        }];
        const grade = Object.keys(s.stocks).find(grade => s.stocks[grade].some(card => card.id === id));
        if (grade) return [{ id: 'acquire', label: gameText('acquire'), readLabel: () => gameText('acquire'), context: pending,
            visible: pending?.kind === 'stock' && option && s.public[grade] === id,
            enabled: available && pending?.kind === 'stock' && option && s.public[grade] === id,
            execute: () => act(() => game.choose([id])),
        }];
        return [];
    });
}
