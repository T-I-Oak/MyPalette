import { SPECIAL_FACES, SPECIAL_FACE_EFFECTS, displayLabel } from '../../src/effectCatalog.js';

const order = ['fame1', 'reroll1', 'draw1', ...SPECIAL_FACES.filter(face => !['fame1', 'reroll1', 'draw1'].includes(face))];
export function createSpecialNoticeCases() {
    const cases = [];
    function add(id, title, faces, used = []) {
        const counts = new Map();
        faces.forEach((face, i) => { if (!used.includes(i)) counts.set(face, (counts.get(face) ?? 0) + 1); });
        const expected = [...counts].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([face, count]) => {
            const effect = { ...SPECIAL_FACE_EFFECTS[face] };
            if (effect.type === 'changeFame') effect.amount *= count;
            else effect.count *= count;
            return effect;
        });
        cases.push({ id, title, faces, used, expected });
    }
    for (const face of SPECIAL_FACES) for (const count of [1, 2, 3, 10]) {
        add(`single-${face}-${count}`, `${displayLabel(face)} × ${count}面`, Array(count).fill(face));
    }
    for (let i = 0; i < SPECIAL_FACES.length; i++) for (let j = i + 1; j < SPECIAL_FACES.length; j++) {
        const a = SPECIAL_FACES[i], b = SPECIAL_FACES[j];
        add(`pair-${a}-${b}`, `${displayLabel(a)} ×2 ＋ ${displayLabel(b)} ×1（離れた同種を合算）`, [a, b, a]);
    }
    add('all-once', '全10種類を各1面', [...SPECIAL_FACES]);
    add('all-three', '全10種類を各3面（30面）', [...SPECIAL_FACES, ...SPECIAL_FACES, ...SPECIAL_FACES]);
    add('all-varied', '全10種類を1〜10面ずつ（55面）', SPECIAL_FACES.flatMap((face, i) => Array(i + 1).fill(face)));
    add('used-excluded', '同じ面3つのうち1つ使用済み：合計2', ['fame1', 'fame1', 'fame1'], [1]);
    add('no-target', '全10種類が使用済み：対象なし', [...SPECIAL_FACES], SPECIAL_FACES.map((_, i) => i));
    return cases;
}
