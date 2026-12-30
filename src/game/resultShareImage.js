import { createResultCover } from './resultCover.js';
import { paintingReady, prepareImage } from './paintingImages.js';
import { APP_COPYRIGHT } from '../appMetadata.js';

const shareSize = Object.freeze({ width: 1584, height: 1640 });

function check(signal) { signal.throwIfAborted(); }
function bounded(promise, signal) {
    return new Promise((resolve, reject) => {
        const abort = () => finish(reject, signal.reason);
        const timer = setTimeout(() => finish(reject, Error('Share preparation timed out')), 12000);
        function finish(callback, value) { clearTimeout(timer); signal.removeEventListener('abort', abort); callback(value); }
        signal.addEventListener('abort', abort, { once: true });
        if (signal.aborted) abort();
        promise.then(value => finish(resolve, value), error => finish(reject, error));
    });
}
function dataURL(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob);
    });
}
async function serialize(node, drawables, signal) {
    const clone = node.cloneNode(true), originals = [node, ...node.querySelectorAll('*')], copies = [clone, ...clone.querySelectorAll('*')];
    for (let i = 0; i < originals.length; i++) {
        check(signal);
        const original = originals[i]; let copy = copies[i];
        if (original instanceof HTMLCanvasElement) {
            const image = document.createElement('img'); image.src = original.toDataURL(); copy.replaceWith(image); copy = image;
        }
        const style = getComputedStyle(original);
        for (const property of style) copy.style.setProperty(property, style.getPropertyValue(property));
        // Container units must become pixels before the clone leaves its sizing container.
        for (const property of ['width', 'height', 'font-size', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'gap']) {
            copy.style.setProperty(property, style.getPropertyValue(property));
        }
        if (original.classList.contains('JournalCoverTitleText')) {
            for (const pseudo of ['::before', '::after']) {
                const decoration = document.createElement('span'), computed = getComputedStyle(original, pseudo);
                for (const property of computed) decoration.style.setProperty(property, computed.getPropertyValue(property));
                decoration.style.content = 'normal'; copy.append(decoration);
            }
        }
        if (original instanceof HTMLImageElement) {
            const drawable = drawables.get(original);
            if (drawable) {
                const canvas = document.createElement('canvas');
                const width = drawable.naturalWidth ?? drawable.width, height = drawable.naturalHeight ?? drawable.height;
                const scale = Math.min(1, original.width * 2 / width, original.height * 2 / height);
                canvas.width = Math.ceil(width * scale); canvas.height = Math.ceil(height * scale);
                const context = canvas.getContext('2d'); context.imageSmoothingQuality = 'high';
                context.drawImage(drawable, 0, 0, canvas.width, canvas.height); copy.src = canvas.toDataURL();
            } else {
                const response = await fetch(original.src, { signal });
                if (!response.ok) throw Error('Share logo unavailable');
                copy.src = await dataURL(await response.blob());
            }
        }
    }
    return new XMLSerializer().serializeToString(clone);
}

export async function createResultShareImage(result, layout, signal) {
    const stage = document.createElement('div'); stage.className = 'ResultShareStage'; stage.inert = true; stage.setAttribute('aria-hidden', 'true');
    const image = document.createElement('div'); image.className = 'ResultShareImage texture-share-backdrop';
    const logo = document.createElement('img'); logo.className = 'ResultShareLogo'; logo.src = `${import.meta.env.BASE_URL}assets/my-palette-logo.png`;
    const paper = document.createElement('div'); paper.className = 'JournalViewport texture-journal-page ResultSharePaper texture-bound-paper JournalPage';
    const cover = createResultCover(result, layout); paper.append(cover.element);
    const copyright = document.createElement('div'); copyright.className = 'ResultShareCopyright texture-share-paper';
    copyright.textContent = `© ${APP_COPYRIGHT.holder} ${APP_COPYRIGHT.year} | ${APP_COPYRIGHT.portal}`;
    image.append(logo, paper, copyright); stage.append(image); document.body.append(stage);
    const remove = () => { cover.dispose(); stage.remove(); }; signal.addEventListener('abort', remove, { once: true });
    try {
        check(signal);
        await bounded(document.fonts.ready, signal);
        const drawables = new Map();
        await Promise.all([...cover.element.querySelectorAll('img')].map(async item => {
            const ready = await paintingReady(item, signal); check(signal); drawables.set(item, ready.image);
        }));
        const ready = await prepareImage(logo, { signal }); check(signal);
        if (ready.status !== 'success') throw new Error(`Share logo unavailable: ${ready.status}`, { cause: ready });
        cover.draw();
        const markup = await bounded(serialize(image, drawables, signal), signal); check(signal);
        const raster = new Image();
        raster.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${shareSize.width}" height="${shareSize.height}"><foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`)}`;
        const decoded = await prepareImage(raster, { signal }); check(signal);
        if (decoded.status !== 'success') throw new Error(`Share raster unavailable: ${decoded.status}`, { cause: decoded });
        const canvas = document.createElement('canvas'); Object.assign(canvas, shareSize);
        canvas.getContext('2d').drawImage(raster, 0, 0);
        return await bounded(new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG encoding failed')), 'image/png')), signal);
    } finally { signal.removeEventListener('abort', remove); remove(); }
}
