import { bindPainting } from './paintingImages.js';
import { artworkLayers, artworkMask } from './paintingArtwork.js';

export function paintingArtworkElement(id, step) {
    const art = document.createElement('div'); art.className = 'PaintingArtwork';
    art.style.setProperty('--painting-mask', artworkMask.css);
    art.classList.toggle('state-incomplete', step < 3);
    for (const layer of artworkLayers(step)) {
        const image = document.createElement('img'); image.className = 'PaintingImage'; image.alt = ''; image.draggable = false;
        bindPainting(image, id, layer.step); image.classList.toggle('state-masked', layer.masked); art.append(image);
    }
    return art;
}
