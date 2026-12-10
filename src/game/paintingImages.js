export const imageTimeout = 4000;
export const paintingURL = (id, step) => `${import.meta.env.BASE_URL}assets/paintings/${id}-${step}.png`;

export function prepareImage(image, { signal, timeout = imageTimeout } = {}) {
    return new Promise(resolve => {
        let settled = false, decoding = false, timer;
        function finish(status) {
            if (settled) return;
            settled = true; clearTimeout(timer);
            image.removeEventListener('load', loaded); image.removeEventListener('error', failed);
            signal?.removeEventListener('abort', aborted);
            const result = status === 'success' ? { status, image } : { status };
            image = null; resolve(result);
        }
        function loaded() {
            if (settled || decoding) return;
            if (!image.naturalWidth) { finish('load-error'); return; }
            decoding = true;
            if (!image.decode) { finish('success'); return; }
            image.decode().then(() => finish('success'), () => finish('decode-error'));
        }
        function failed() { finish('load-error'); }
        function aborted() { finish('aborted'); }
        if (signal?.aborted) { aborted(); return; }
        timer = setTimeout(() => finish('timeout'), timeout);
        image.addEventListener('load', loaded); image.addEventListener('error', failed);
        signal?.addEventListener('abort', aborted, { once: true });
        if (image.complete) loaded();
    });
}

export function loadPainting(id, step, options) {
    const image = new Image(); image.src = paintingURL(id, step);
    return prepareImage(image, options).then(result => options?.signal?.aborted ? { status: 'aborted' } : drawablePainting(result));
}

function drawablePainting(result) {
    if (result.status === 'success' || result.status === 'aborted') return result;
    return { status: 'success', image: missingPainting() };
}

export function missingPainting() {
    const canvas = document.createElement('canvas'); canvas.width = 1536; canvas.height = 1024;
    const context = canvas.getContext('2d');
    context.fillStyle = '#eee9df'; context.fillRect(0, 0, 1536, 1024);
    context.save(); context.translate(720, 476); context.strokeStyle = '#aaa397'; context.lineWidth = 5;
    context.lineCap = context.lineJoin = 'round';
    context.strokeRect(0, 0, 96, 72);
    context.beginPath(); context.arc(27, 22, 7, 0, Math.PI * 2); context.stroke();
    context.beginPath(); context.moveTo(8, 62); context.lineTo(33, 37); context.lineTo(52, 55);
    context.lineTo(68, 36); context.lineTo(88, 62); context.moveTo(9, 6); context.lineTo(87, 66); context.stroke();
    context.restore(); return canvas;
}

const requests = new WeakMap();
export function bindPainting(image, id, step) {
    requests.get(image)?.controller.abort();
    const controller = new AbortController();
    image.classList.remove('state-unavailable');
    image.src = paintingURL(id, step);
    const ready = prepareImage(image, { signal: controller.signal }).then(result => {
        if (controller.signal.aborted) return result;
        const drawable = drawablePainting(result);
        if (!controller.signal.aborted && result.status !== 'success' && result.status !== 'aborted') {
            image.classList.add('state-unavailable'); image.src = drawable.image.toDataURL();
        }
        return drawable;
    });
    requests.set(image, { controller, ready });
    return ready;
}
export function paintingReady(image, signal) {
    const request = requests.get(image);
    if (request) {
        const abort = () => request.controller.abort();
        if (signal?.aborted) abort();
        else signal?.addEventListener('abort', abort, { once: true });
        return request.ready.finally(() => signal?.removeEventListener('abort', abort));
    }
    return prepareImage(image, { signal }).then(result => {
        if (!signal?.aborted) image.classList.toggle('state-unavailable', result.status !== 'success');
        return result;
    });
}
export function releasePaintings(root) {
    for (const image of root.querySelectorAll('img')) {
        requests.get(image)?.controller.abort(); requests.delete(image);
    }
}
