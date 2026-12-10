export function createShareController({ generate, share, update, copied }) {
    let generation = 0, task, blob, state = 'idle', sending = false;
    function set(next) { state = next; update(next); }
    return {
        get state() { return state; },
        async prepare() {
            if (state === 'disposed') return;
            const token = ++generation; task?.abort(); task = new AbortController(); blob = null; set('preparing');
            try {
                const image = await generate(task.signal);
                if (token !== generation) return;
                blob = image; set(sending ? 'sharing' : 'ready');
            } catch {
                if (token === generation) set('failed');
            }
        },
        async send(text) {
            if (!(state === 'ready' || (state === 'failed' && blob)) || sending) return;
            const token = generation; sending = true; set('sharing');
            try {
                const outcome = await share(blob, text);
                if (token !== generation) return;
                set('ready'); if (outcome === 'copied') copied(text);
            } catch { if (token === generation) set('failed'); }
            finally {
                sending = false;
                if (token !== generation && state === 'sharing' && blob) set('ready');
            }
        },
        retry(text) { return blob ? this.send(text) : this.prepare(); },
        dispose() { ++generation; task?.abort(); blob = null; set('disposed'); },
    };
}
