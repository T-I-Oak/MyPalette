import { FIELD_WIDTH, FIELD_DEPTH, FIELD_VIEW_COSINE, fieldCenterVertices } from './field.js';
import { READY_HEIGHT } from './pose.js';

const controlFont = 24;
const rerollRightsWidth = 36 + 4 + controlFont * 4;
const rerollButtonWidth = characters => 30 + 2 + controlFont * characters + 12 + 2;
export const paletteFixedSize = Object.freeze({
    width: rerollRightsWidth + 6 * 2 + rerollButtonWidth(7) + rerollButtonWidth(6),
    height: 50 + 36 + 40,
});

export const paletteMetrics = Object.freeze({ pixelsPerUnit: 20, padding: 8 });
const projectedHeight = FIELD_DEPTH * FIELD_VIEW_COSINE;
const viewSine = Math.sqrt(1 - FIELD_VIEW_COSINE ** 2);
export const paletteDieTop = -Math.min(...fieldCenterVertices().map(point=>point.z))*FIELD_VIEW_COSINE +
    READY_HEIGHT * viewSine + Math.sqrt(3);
// Physical expansion changes the camera range, not the screen layout requirements.
export function paletteSizeForScale() {
    return {
        width:Math.ceil(FIELD_WIDTH*paletteMetrics.pixelsPerUnit+paletteMetrics.padding*2),
        height:Math.ceil((projectedHeight/2+Math.max(projectedHeight/2,paletteDieTop))*paletteMetrics.pixelsPerUnit+paletteMetrics.padding*2),
    };
}
export const paletteStandardSize = Object.freeze(paletteSizeForScale());

export function paletteCameraBounds(width, height,scale=1) {
    const unit = paletteMetrics.pixelsPerUnit / scale;
    const bottom = -projectedHeight*scale / 2 - paletteMetrics.padding / unit;
    return { left: -width / unit / 2, right: width / unit / 2, bottom, top: bottom + height / unit };
}
