export const paintingSize = Object.freeze({ width: 1536, height: 1024 });

const angle = 135, start = .21, end = .8;
export const artworkMask = Object.freeze({ angle, start, end,
    css: `linear-gradient(${angle}deg, transparent ${start * 100}%, #000 ${end * 100}%)` });

export function artworkLayers(step) {
    const layers = [];
    if (step > 0) layers.push({ step, masked: false });
    if (step < 3) layers.push({ step: step + 1, masked: true });
    return layers;
}

export function artworkMaskLine(width, height) {
    const radians = artworkMask.angle * Math.PI / 180;
    const x = Math.sin(radians), y = -Math.cos(radians);
    const half = (Math.abs(width * x) + Math.abs(height * y)) / 2;
    return [width / 2 - x * half, height / 2 - y * half, width / 2 + x * half, height / 2 + y * half];
}
