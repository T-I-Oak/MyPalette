export const paintingLayoutOptions = Object.freeze({ maxAngle: 30, minOverlap: .1, maxOverlap: .3, candidates: 6, iterations: 18 });
const WIDTH = 1.5, HEIGHT = 1, EPSILON = 1e-9;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const subtract = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });

export function paintingPolygon({ x, y, angle }) {
    const radians = angle * Math.PI / 180, cos = Math.cos(radians), sin = Math.sin(radians);
    return [[-.75, -.5], [.75, -.5], [.75, .5], [-.75, .5]]
        .map(([px, py]) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos }));
}

function clip(polygon, boundary) {
    let output = polygon;
    for (let i = 0; i < boundary.length && output.length; i++) {
        const origin = boundary[i], edge = subtract(boundary[(i + 1) % boundary.length], origin);
        const input = output; output = [];
        for (let j = 0; j < input.length; j++) {
            const a = input[j], b = input[(j + 1) % input.length];
            const da = cross(edge, subtract(a, origin)), db = cross(edge, subtract(b, origin));
            if (da >= 0) output.push(a);
            if ((da >= 0) !== (db >= 0)) {
                const t = da / (da - db);
                output.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
            }
        }
    }
    return output;
}

function edges(polygon) { return polygon.map((a, i) => [a, polygon[(i + 1) % polygon.length]]); }
function unionLength(polygons, x) {
    const intervals = polygons.flatMap(polygon => {
        const ys = edges(polygon).flatMap(([a, b]) => (a.x <= x && b.x > x) || (b.x <= x && a.x > x)
            ? [a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)] : []);
        return ys.length ? [[Math.min(...ys), Math.max(...ys)]] : [];
    }).sort((a, b) => a[0] - b[0]);
    let total = 0, end = -Infinity;
    for (const [low, high] of intervals) { total += Math.max(0, high - Math.max(low, end)); end = Math.max(end, high); }
    return total;
}

export function overlapArea(polygon, existing) {
    const polygons = existing.map(other => clip(other, polygon)).filter(shape => shape.length >= 3);
    const segments = polygons.flatMap(edges), xs = polygons.flatMap(shape => shape.map(point => point.x));
    for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
        const [a, b] = segments[i], [c, d] = segments[j], ab = subtract(b, a), cd = subtract(d, c);
        const denominator = cross(ab, cd);
        if (Math.abs(denominator) < EPSILON) continue;
        const ac = subtract(c, a), t = cross(ac, cd) / denominator, u = cross(ac, ab) / denominator;
        if (t > 0 && t < 1 && u > 0 && u < 1) xs.push(a.x + t * ab.x);
    }
    xs.sort((a, b) => a - b);
    let area = 0;
    for (let i = 1; i < xs.length; i++) {
        const width = xs[i] - xs[i - 1];
        if (width > EPSILON) area += width * unionLength(polygons, (xs[i] + xs[i - 1]) / 2);
    }
    return area;
}

export function layoutBounds(paintings) {
    if (!paintings.length) return { x: 0, y: 0, width: 0, height: 0 };
    const points = paintings.flatMap(paintingPolygon), xs = points.map(p => p.x), ys = points.map(p => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export function createPaintingLayout(cards, aspectRatio, random = Math.random) {
    const options = paintingLayoutOptions, paintings = [], polygons = [];
    for (const { id } of cards) {
        const angle = (random() * 2 - 1) * options.maxAngle;
        let best, score = Infinity;
        for (let i = 0; i < (paintings.length ? options.candidates : 1); i++) {
            let candidate = { id, x: 0, y: 0, angle };
            if (paintings.length) {
                const anchor = paintings[Math.floor(random() * paintings.length)];
                const direction = random() * 2 * Math.PI;
                const target = options.minOverlap + random() * (options.maxOverlap - options.minOverlap);
                const bounds = layoutBounds(paintings);
                let low = 0, high = Math.hypot(bounds.width, bounds.height) + WIDTH + HEIGHT;
                for (let j = 0; j < options.iterations; j++) {
                    const distance = (low + high) / 2;
                    candidate = { id, x: anchor.x + Math.cos(direction) * distance, y: anchor.y + Math.sin(direction) * distance, angle };
                    if (overlapArea(paintingPolygon(candidate), polygons) / (WIDTH * HEIGHT) > target) low = distance;
                    else high = distance;
                }
            }
            const bounds = layoutBounds([...paintings, candidate]);
            const size = Math.max(bounds.width / aspectRatio, bounds.height);
            if (size < score) { best = candidate; score = size; }
        }
        paintings.push(best); polygons.push(paintingPolygon(best));
    }
    return { version: 1, paintingSize: { width: WIDTH, height: HEIGHT }, paintings, bounds: layoutBounds(paintings) };
}
