const cardAreas = ['deck', 'hand', 'field', 'discard', 'shipped'];

export function cardLocations(state) {
    const entries = cardAreas.flatMap(area => state[area].map(card => [card.id, area]));
    entries.push(...Object.values(state.stocks).flat().map(card => [card.id, 'stock']));
    return new Map(entries);
}
