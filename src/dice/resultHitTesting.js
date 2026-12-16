const VIEW_BOX_SIZE = 100;
const SPECIAL_FACE_OFFSET = 25;
const SPECIAL_FACE_SIZE = 50;
const DOCUMENT_POSITION_FOLLOWING = 4;

export function containsResultPixel(pixels, x, y) {
    // object-fit: contain centers the artwork in a square result box.
    const size = Math.max(pixels.width, pixels.height);
    const px = Math.floor(x*size-(size-pixels.width)/2);
    const py = Math.floor(y*size-(size-pixels.height)/2);
    return px>=0 && py>=0 && px<pixels.width && py<pixels.height &&
        pixels.data[(py*pixels.width+px)*4+3] > 0;
}

// The SVG shares the image's animated coordinate system, including ancestor CSS scaling.
export function resultContainsPoint(visual, graphics, clientX, clientY) {
    if (visual.result.hidden) return false;
    const matrix = visual.frame.getScreenCTM();
    if (!matrix) return false;
    const inverse = matrix.inverse();
    const point = { x: inverse.a*clientX + inverse.c*clientY + inverse.e,
        y: inverse.b*clientX + inverse.d*clientY + inverse.f };
    if (visual.result.classList.contains('state-special')) {
        return visual.framePath.isPointInFill(point) || visual.framePath.isPointInStroke(point) ||
            graphics.contains(visual.resultKey, (point.x-SPECIAL_FACE_OFFSET)/SPECIAL_FACE_SIZE,
                (point.y-SPECIAL_FACE_OFFSET)/SPECIAL_FACE_SIZE);
    }
    return graphics.contains(visual.resultKey, point.x/VIEW_BOX_SIZE, point.y/VIEW_BOX_SIZE);
}

export function pickResult(visuals, graphics, x, y) {
    const candidates = [...visuals].filter(([, visual]) => !visual.result.hidden);
    candidates.sort(([, a], [, b]) => Number(b.result.style.zIndex)-Number(a.result.style.zIndex) ||
        (a.result.compareDocumentPosition(b.result) & DOCUMENT_POSITION_FOLLOWING ? 1 : -1));
    return candidates.find(([, visual]) => resultContainsPoint(visual, graphics, x, y))?.[0] ?? null;
}
