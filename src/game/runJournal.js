export function createRunJournal(initialCredit = 3) {
    let sequence = 0, peak = null;
    const requests = [], progress = new Map();
    return {
        request(day, card) { requests.push({ day, order: ++sequence, card: { ...card } }); },
        progress(day, card) {
            if (card.step > (progress.get(card.id)?.card.step ?? 0)) {
                progress.set(card.id, { day, order: ++sequence, card: { ...card } });
            }
        },
        credit(day, value) {
            if (value > (peak?.value ?? initialCredit)) peak = { day, order: ++sequence, value };
        },
        snapshot() { return structuredClone({ requests, progress: [...progress.values()], credit: peak }); },
    };
}

export function journalDays(snapshot, lastDay) {
    const events = [
        ...snapshot.requests.map(event => ({ ...event, kind: 'request' })),
        ...snapshot.progress.map(event => ({ ...event, kind: 'progress' })),
        ...(snapshot.credit ? [{ ...snapshot.credit, kind: 'credit' }] : []),
    ].sort((a, b) => a.order - b.order);
    return Array.from({ length: lastDay }, (_, index) => {
        const day = index + 1;
        return { day, events: [
            ...(day === 1 ? [{ kind: 'open' }] : []),
            ...events.filter(event => event.day === day),
            ...(day === lastDay ? [{ kind: 'close' }] : []),
        ] };
    }).filter(entry => entry.events.length);
}
