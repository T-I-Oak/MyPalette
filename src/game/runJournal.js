// Defined here because engine.js already depends on this module; defining it
// in engine.js and importing it back would create a cycle.
export const INITIAL_CREDIT = 3;

export function createRunJournal() {
    let sequence = 0;
    const requests = [], progress = [], declines = [];
    return {
        request(day, card) { requests.push({ day, order: ++sequence, card: { ...card } }); },
        progress(day, card, fromStep) {
            if (card.step !== fromStep) progress.push({ day, order: ++sequence, fromStep, card: { ...card } });
        },
        decline(day, card) { declines.push({ day, order: ++sequence, card: { ...card } }); },
        nextOrder() { return ++sequence; },
        snapshot(peak = null) {
            return structuredClone({ requests, progress, declines, credit: peak?.value > INITIAL_CREDIT ? peak : null });
        },
    };
}

export function journalDays(snapshot, lastDay) {
    const events = [
        ...snapshot.requests.map(event => ({ ...event, kind: 'request' })),
        ...snapshot.progress.map(event => ({ ...event, kind: 'progress' })),
        ...snapshot.declines.map(event => ({ ...event, kind: 'decline' })),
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
