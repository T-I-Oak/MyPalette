import { loadPainting, paintingURL } from './paintingImages.js';
import { artworkLayers } from './paintingArtwork.js';

const parallelLimit = 2, imageLimit = 6;
function achievementPaintings(id, step, url) {
    return [...new Set([...artworkLayers(step), ...artworkLayers(step + 1)].map(layer => layer.step))]
        .map(step => ({ id, step, key: url(id, step) }));
}

export function createPaintingPreload({ load = loadPainting, url = paintingURL } = {}) {
    const entries = new Map(), background = new Map(), users = new Set();
    let clock = 0, clearing = false;
    function wanted() {
        const requests = new Map();
        for (const user of users) for (const request of user.requests) requests.set(request.key, request);
        for (const [key, request] of background) if (!request.done && !requests.has(key)) requests.set(key, request);
        return requests;
    }
    function pinned(key) { return [...users].some(user => user.requests.some(request => request.key === key)); }
    function remove(key) {
        const entry = entries.get(key); entries.delete(key); entry.controller.abort();
        entry.result = null;
    }
    function pump() {
        if (clearing) return;
        const requests = wanted();
        for (const [key, entry] of entries) if (!requests.has(key) && entry.loading) remove(key);
        for (const [key, request] of requests) {
            if (entries.has(key)) continue;
            if ([...entries.values()].filter(entry => entry.loading).length >= parallelLimit) break;
            if (entries.size >= imageLimit) {
                const available = [...entries].filter(([key, entry]) => !entry.loading && !pinned(key))
                    .sort((a, b) => a[1].used - b[1].used);
                if (!available.length) break;
                remove(available[0][0]);
            }
            const entry = { controller: new AbortController(), loading: true, result: null, used: ++clock };
            entries.set(key, entry);
            load(request.id, request.step, { signal: entry.controller.signal }).then(result => {
                if (entries.get(key) !== entry) return;
                entry.loading = false; entry.result = result;
                if (background.has(key)) background.get(key).done = true;
                for (const user of [...users]) user.check();
                pump();
            });
        }
    }
    return {
        get size() { return entries.size; },
        sync(field) {
            const previous = new Map(background);
            background.clear();
            for (const card of field) if (card.step < 3) {
                for (const request of achievementPaintings(card.id, card.step, url)) {
                    background.set(request.key, previous.get(request.key) ?? { ...request, done: Boolean(entries.get(request.key)?.result) });
                }
            }
            pump();
        },
        prepare(id, step, signal) {
            if (signal?.aborted) return Promise.resolve({ status: 'aborted' });
            return new Promise(resolve => {
                let settled = false;
                const user = { requests: achievementPaintings(id, step, url), check };
                function release() { users.delete(user); pump(); }
                function finish(status) {
                    if (settled) return;
                    settled = true; signal?.removeEventListener('abort', abort);
                    if (status === 'success') {
                        const images = new Map(user.requests.map(request => {
                            const entry = entries.get(request.key); entry.used = ++clock;
                            return [request.step, entry.result.image];
                        }));
                        resolve({ status, images, release });
                    } else { release(); resolve({ status }); }
                }
                function check() {
                    const results = user.requests.map(request => entries.get(request.key)?.result);
                    if (results.every(result => result?.image)) finish('success');
                }
                function abort() { finish('aborted'); }
                user.abort = () => { if (settled) release(); else abort(); };
                users.add(user); signal?.addEventListener('abort', abort, { once: true });
                pump(); check();
            });
        },
        clear() {
            clearing = true;
            background.clear();
            for (const user of [...users]) user.abort();
            for (const key of [...entries.keys()]) remove(key);
            clearing = false;
        },
    };
}
