import { loadPainting } from '../paintingImages.js';
import { artworkLayers, artworkMask, artworkMaskLine, paintingSize } from '../paintingArtwork.js';

export async function paintingPreview(id, step, options) {
    const layers = artworkLayers(step);
    const results = await Promise.all(layers.map(layer => loadPainting(id, layer.step, options)));
    if (options?.signal?.aborted) return null;
    return composePaintingPreview(step, new Map(layers.map((layer, index) =>
        [layer.step, results[index].image])));
}

export function composePaintingPreview(step, prepared) {
    const layers = artworkLayers(step);
    const images = layers.map(layer => prepared.get(layer.step));
    const canvas = document.createElement('canvas');
    const { width, height } = paintingSize;
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = getComputedStyle(document.body).getPropertyValue('--ui-surface').trim();
    context.fillRect(0, 0, width, height);
    for (const [index, layer] of layers.entries()) {
        if (!layer.masked) { context.drawImage(images[index], 0, 0, width, height); continue; }
        const overlay = document.createElement('canvas'); overlay.width = width; overlay.height = height;
        const mask = overlay.getContext('2d'); mask.drawImage(images[index], 0, 0, width, height);
        const gradient = mask.createLinearGradient(...artworkMaskLine(width, height));
        gradient.addColorStop(artworkMask.start, 'rgba(0,0,0,0)');
        gradient.addColorStop(artworkMask.end, '#000');
        mask.globalCompositeOperation = 'destination-in'; mask.fillStyle = gradient; mask.fillRect(0, 0, width, height);
        context.drawImage(overlay, 0, 0); overlay.width = overlay.height = 0;
    }
    return canvas;
}
