import { createElement } from '../ui/dom.js';
import { paintingArtworkElement as artwork } from './paintingArtworkElement.js';
import { paintingCertificate } from './paintingCertificate.js';

export function framedArtwork(id, step) {
    const frame = createElement('div', 'GalleryFrame texture-beveled-frame');
    for (const side of ['top', 'right', 'bottom', 'left']) {
        const edge = createElement('span', 'FrameEdge'); edge.dataset.edge = side;
        edge.setAttribute('aria-hidden', 'true'); frame.append(edge);
    }
    frame.append(artwork(id, step)); return frame;
}

export function galleryCertificate(id, step) {
    const certificate = paintingCertificate(id);
    certificate.classList.add('texture-inset-outline');
    certificate.querySelector('.PaintingAtelierSignature').classList.add('texture-inset-divider');
    if (step === 3) {
        const ribbon = createElement('img', 'GalleryCompletionRibbon');
        ribbon.src = `${import.meta.env.BASE_URL}assets/gallery/completion-ribbon.png`;
        ribbon.alt = ''; ribbon.draggable = false; ribbon.setAttribute('aria-hidden', 'true');
        certificate.append(ribbon);
    }
    return certificate;
}
