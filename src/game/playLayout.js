export const playMetrics = Object.freeze({ width: 400, height: 640 });
export const playOffsets = Object.freeze({ topLeftOffset: { x: 0, y: 0 }, bottomRightOffset: { x: 0, y: 0 } });
// 固定層のボタン高さ36＋下余白4。描画領域のオフセットとは独立させる。
export const playActionBottomInset = 40;
export const playFixedSize = Object.freeze({ width: 24 * 9 + 24 + 2, height: 36 + 40 + 36 });

export function playStandardSize(count) {
    return { width: playMetrics.width * Math.max(1, count), height: playMetrics.height };
}
export function layoutPlay(count, width = count * playMetrics.width, height = playMetrics.height) {
    const left = (width - count * playMetrics.width) / 2;
    const top = (height - playMetrics.height) / 2;
    return Array.from({ length: count }, (_, index) => ({ x: left + index * playMetrics.width, y: top }));
}
export function paintingFacing(centerX, areaWidth) {
    const playerDistance = 2000;
    return Math.atan2(areaWidth / 2 - centerX, playerDistance);
}
