const EFFECT_NOTICE_MS = 3000;

export function createEffectNoticeQueue({ show, hide, schedule = setTimeout, cancel = clearTimeout }) {
    const pending = [];
    let active = null, timer = null, paused = false, disposed = false;
    function retire() {
        if (timer !== null) cancel(timer);
        timer = null;
        if (active) { const previous = active; active = null; hide(previous); }
    }
    function start() {
        if (disposed || paused || active || !pending.length) return;
        const event = active = pending.shift(); show(event);
        timer = schedule(() => {
            if (disposed || active !== event) return;
            retire(); start();
        }, EFFECT_NOTICE_MS);
    }
    return {
        get busy() { return !!active || pending.length > 0; },
        enqueue(events) {
            if (disposed || !events.length) return;
            pending.push(...events);
            if (!paused) retire();
            start();
        },
        pause(value) { paused = value; start(); },
        dispose() { disposed = true; pending.length = 0; retire(); },
    };
}
