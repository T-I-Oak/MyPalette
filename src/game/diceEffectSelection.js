const effectTypes = new Set(['reroll', 'changeColor', 'changeMaterial', 'changeSpecialFace', 'useDie']);

export function isDiceEffectSelection(request) {
    return request?.kind === 'dice' && effectTypes.has(request.effectType);
}

export function canSelectEffectDie(request, die) {
    return isDiceEffectSelection(request) && Boolean(die && !die.used && Number.isInteger(die.current) &&
        die.faces[die.current] && request.options.some(option => option.id === die.id));
}

export function canConfirmDiceEffect(request, selected, dice) {
    return isDiceEffectSelection(request) && selected.size >= request.min && selected.size <= request.max &&
        [...selected].every(id => canSelectEffectDie(request, dice.find(die => die.id === id)));
}
