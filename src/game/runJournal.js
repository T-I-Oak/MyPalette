export function createRunJournal(initialCredit = 3) {
    let sequence = 0, peak = null;
    const requests = [], progress = [], declines = [];
    return {
        request(day, card) { requests.push({ day, order: ++sequence, card: { ...card } }); },
        progress(day, card, fromStep = 0) {
            if (card.step !== fromStep) progress.push({ day, order: ++sequence, fromStep, card: { ...card } });
        },
        decline(day, card) { declines.push({ day, order: ++sequence, card: { ...card } }); },
        credit(day, value) {
            if (value > (peak?.value ?? initialCredit)) peak = { day, order: ++sequence, value };
        },
        snapshot() { return structuredClone({ requests, progress, declines, credit: peak }); },
    };
}

export function journalDays(snapshot, lastDay) {
    const events = [
        ...snapshot.requests.map(event => ({ ...event, kind: 'request' })),
        ...snapshot.progress.map(event => ({ ...event, kind: 'progress' })),
        ...(snapshot.declines ?? []).map(event => ({ ...event, kind: 'decline' })),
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

export function journalEventKey(event) {
    if (event.kind === 'progress') {
        if (event.card.step === 3) return 'journalShip';
        return `journal${event.card.step < event.fromStep ? 'Retreat' : 'Progress'}${event.card.step}`;
    }
    return { request: 'journalRequest', decline: 'journalDecline', credit: 'journalCredit', open: 'journalOpen', close: 'journalClose' }[event.kind];
}
