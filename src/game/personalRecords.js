export const RANKING_LIMIT = 10;
const REPRESENTATIVE_LIMIT = 3;
const COMPLETED_STEP = 3;
export const rankingMetrics = ['fame', 'day', 'shipped', 'maxCredit'];

export function emptyRecords() {
    return { unlocked: false, cards: {}, totalGames: 0, counts: {}, results: [] };
}

export function gamePeaks(result) {
    const cards = {};
    for (const { card } of [...result.journal.requests, ...result.journal.progress]) {
        cards[card.id] = Math.max(cards[card.id] ?? 0, card.step);
    }
    return cards;
}

export function rankedResults(records, metric, limit = RANKING_LIMIT) {
    return [...records.results].sort((a, b) => b[metric] - a[metric] || b.endedAt - a.endedAt || b.order - a.order).slice(0, limit);
}

export function recordResult(previous, result, endedAt = Date.now()) {
    return recordResultDetails(previous, result, endedAt).records;
}

export function recordResultDetails(previous, result, endedAt = Date.now()) {
    const next = structuredClone(previous), peaks = gamePeaks(result);
    next.totalGames++; next.unlocked = true;
    for (const [id, step] of Object.entries(peaks)) {
        next.cards[id] = Math.max(next.cards[id] ?? 0, step);
        next.counts[id] ??= [0, 0, 0, 0];
        next.counts[id][step]++;
    }
    const reached = (id, step) => next.counts[id].slice(step).reduce((sum, n) => sum + n, 0);
    const paintings = Object.entries(peaks).sort(([a, sa], [b, sb]) =>
        sb - sa || reached(a, sa) - reached(b, sb) || b.localeCompare(a))
        .slice(0, REPRESENTATIVE_LIMIT).map(([id, step]) => ({ id, step }));
    const entry = { order: next.totalGames, endedAt, fame: result.fame, day: result.day,
        shipped: result.shipped.length, maxCredit: result.maxCredit, paintings };
    next.results.push(entry);
    next.results = [...new Map(rankingMetrics.flatMap(metric => rankedResults(next, metric))
        .map(entry => [entry.order, entry])).values()];
    return { records: next, entry };
}

export function achievementRates(records, id) {
    const counts = records.counts[id];
    const acquired = counts.reduce((sum, n) => sum + n, 0), shipped = counts[COMPLETED_STEP];
    return [[acquired, records.totalGames], [shipped, records.totalGames], [shipped, acquired]];
}

export function formatRate(numerator, denominator) {
    return `${(100 * numerator / denominator).toFixed(1)}% (${numerator}/${denominator})`;
}
