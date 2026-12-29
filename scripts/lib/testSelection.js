import { createFullPlan } from './sourceTestPlan.js';

function checkPath(file) {
    if (typeof file !== 'string' || file.includes('\\') || file.startsWith('/') || /^[A-Za-z]:/.test(file) || file.split('/').some(p => !p || p === '.' || p === '..'))
        throw Error(`blocked: invalid path: ${file}`);
}
function matchingTest(source) {
    return `tests/implementation/${source.replace(/\.(?:js|cjs|json)$/, '').replace(/^src\//, '')}.test.js`;
}
export function classifyPath(file) {
    checkPath(file);
    if (/^(docs\/|scripts\/verification\.md$)/.test(file) || /^(?:README(?:\.[^/]+)?|LICENSE(?:\.[^/]+)?)$/.test(file))
        return { kind: 'documentation', effect: 'none' };
    if (/^(?:dist\/|tmp_|dev_)/.test(file)) return { kind: 'generated-output', effect: 'none' };
    if (/^tests\/(?:implementation|spec)\/.+\.test\.js$/.test(file)) return { kind: 'test', effect: 'direct-test' };
    if (/^(?:src\/.+\.js|scripts\/.+\.(?:js|cjs)|tests\/helpers\/.+\.js|public\/data\/.+\.json)$/.test(file))
        return { kind: 'source', effect: 'direct-source' };
    if (/^(?:\.github\/|\.git(?:ignore|attributes)$|package(?:-lock)?\.json$|vite\.config\.js$|(?:index|dev)\.html$|dev-data\/.+\.json$)/.test(file))
        return { kind: 'configuration', effect: 'always-only' };
    if (/^src\/.+\.css$/.test(file) || /^public\/(?:assets|data)\//.test(file)) return { kind: 'resource', effect: 'always-only' };
    if (/^tests\/.+\.js$/.test(file)) return { kind: 'test-support', effect: 'always-only' };
    throw Error(`blocked: unclassified path: ${file}`);
}

export function selectTests({ declarations, changes = [], removedPaths = [], full = false }) {
    const removed = new Set(removedPaths), bySource = new Map(), byTest = new Map();
    for (const declaration of declarations) {
        const { source, testFile, always, changed } = declaration;
        checkPath(testFile);
        if (typeof always !== 'boolean' || typeof changed !== 'boolean' || !always && !changed || byTest.has(testFile) || removed.has(testFile))
            throw Error(`blocked: invalid declaration: ${testFile}`);
        if (source === null) {
            if (!/^tests\/spec\/[^/]+\.test\.js$/.test(testFile)) throw Error(`blocked: invalid requirement test: ${testFile}`);
        } else {
            checkPath(source);
            if (classifyPath(source).effect !== 'direct-source' || matchingTest(source) !== testFile || bySource.has(source) || removed.has(source))
                throw Error(`blocked: invalid source/test correspondence: ${source} -> ${testFile}`);
            bySource.set(source, declaration);
        }
        byTest.set(testFile, declaration);
    }
    const reasons = new Map();
    const classifications = [...new Set(changes)].map(file => {
        const classification = { file, ...classifyPath(file) };
        const declaration = classification.effect === 'direct-source' ? bySource.get(file) : classification.effect === 'direct-test' ? byTest.get(file) : null;
        if (declaration) {
            if (!reasons.has(declaration.testFile)) reasons.set(declaration.testFile, []);
            reasons.get(declaration.testFile).push({ change: file, condition: classification.effect === 'direct-source' ? 'source-changed' : 'test-changed' });
            return { ...classification, reason: 'direct source/test correspondence', testFile: declaration.testFile };
        }
        if (classification.effect === 'direct-source') {
            if (removed.has(file) && removed.has(matchingTest(file))) return { ...classification, reason: 'source and matching test removed' };
            throw Error(`blocked: source has no matching test: ${file}`);
        }
        if (classification.effect === 'direct-test') {
            if (removed.has(file)) return { ...classification, reason: 'test removed; current correspondence checked by inspect' };
            throw Error(`blocked: test has no declaration: ${file}`);
        }
        return { ...classification, reason: classification.effect === 'none' ? 'non-executable input' : 'always sections cover connections; no direct changed section' };
    });
    const units = createFullPlan(declarations).map(unit => {
        if (!unit.selected) return { ...unit, reasons: [] };
        const causes = unit.section === 'always' ? [{ condition: 'always' }] : full ? [{ condition: 'explicit-full' }] : reasons.get(unit.testFile) ?? [];
        const selected = causes.length > 0;
        return { ...unit, selected, status: selected ? 'planned' : 'not-selected', reasons: causes,
            reason: selected ? causes.map(cause => cause.condition).join(', ') : 'own source and test unchanged' };
    });
    return { units, classifications };
}
