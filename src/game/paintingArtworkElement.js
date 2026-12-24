import { bindPainting } from './paintingImages.js';
import { artworkLayers, artworkMask } from './paintingArtwork.js';
import { bindAttribute } from '../ui/localization.js';

export function paintingArtworkElement(id, step, readAlt) {
    const art = document.createElement('div');
    art.className = 'PaintingArtwork texture-paper texture-outlined';
    art.style.setProperty('--painting-mask', artworkMask.css);
    for (const layer of artworkLayers(step)) {
        const image = document.createElement('img');
        image.className = 'PaintingImage';
        image.draggable = false;
        if (readAlt) bindAttribute(image, 'alt', () => readAlt(layer.step));
        else image.alt = '';
        bindPainting(image, id, layer.step);
        image.classList.toggle('state-masked', layer.masked);
        art.append(image);
    }
    return art;
}
