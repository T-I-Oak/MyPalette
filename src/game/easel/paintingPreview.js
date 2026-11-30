import { artworkLayers, artworkMask, artworkMaskLine, paintingSize } from '../paintingArtwork.js';

async function loadImage(id, step) {
    const image = new Image();
    image.src = `${import.meta.env.BASE_URL}assets/paintings/${id}-${step}.png`;
    await image.decode();
    return image;
}

export async function paintingPreview(id, step) {
    const layers = artworkLayers(step);
    const images = await Promise.all(layers.map(layer => loadImage(id, layer.step)));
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
