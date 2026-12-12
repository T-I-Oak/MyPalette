import { paintingArtworkElement as artwork } from './paintingArtworkElement.js';
import { paintingCertificate } from './paintingCertificate.js';
const element = (tag, className) => { const node = document.createElement(tag); node.className = className; return node; };

export function framedArtwork(id, step) {
    const frame = element('div', 'GalleryFrame texture-beveled-frame');
    for (const side of ['top', 'right', 'bottom', 'left']) {
        const edge = element('span', 'FrameEdge'); edge.dataset.edge = side;
        edge.setAttribute('aria-hidden', 'true'); frame.append(edge);
    }
    frame.append(artwork(id, step)); return frame;
}

export function galleryCertificate(id, step) {
    const certificate = paintingCertificate(id);
    if (step === 3) {
        const ribbon = element('img', 'GalleryCompletionRibbon');
        ribbon.src = `${import.meta.env.BASE_URL}assets/gallery/completion-ribbon.png`;
        ribbon.alt = ''; ribbon.draggable = false; ribbon.setAttribute('aria-hidden', 'true');
        certificate.append(ribbon);
    }
    return certificate;
}
