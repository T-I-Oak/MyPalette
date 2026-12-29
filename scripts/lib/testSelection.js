import path from 'node:path';
import { parseAst } from 'rollup/parseAst';
import { createFullPlan } from './sourceTestPlan.js';

function checkPath(file) {
    if (typeof file !== 'string' || file.includes('\\') || file.startsWith('/') || /^[A-Za-z]:/.test(file) || file.split('/').some(p => !p || p === '.' || p === '..')) throw Error(`blocked: invalid path: ${file}`);
}
export function classifyPath(file) {
    checkPath(file);
    if (/^(docs\/|scripts\/verification\.md$)/.test(file)) return { kind: 'documentation', effect: 'none' };
    if (/^(?:README(?:\.[^/]+)?|LICENSE(?:\.[^/]+)?)$/.test(file)) return { kind: 'documentation', effect: 'none' };
    if (/^(?:dist\/|tmp_|dev_)/.test(file)) return { kind: 'generated-output', effect: 'none' };
    if (/^(\.github\/|\.git(?:ignore|attributes)$|package(?:-lock)?\.json$|vite\.config\.js$|(?:index|dev)\.html$)/.test(file)) return { kind: 'configuration', effect: 'full' };
    if (/^src\/.+\.(?:js|css)$/.test(file)) return { kind: 'product', effect: 'graph' };
    if (/^(?:scripts\/.+\.(?:cjs|js)|tests\/.+\.js)$/.test(file)) return { kind: 'verification', effect: 'graph' };
    if (/^public\/(?:assets|data)\//.test(file)) return { kind: 'resource', effect: 'graph' };
    if (/^dev-data\/.+\.json$/.test(file)) return { kind: 'developer-data', effect: 'full' };
    throw Error(`blocked: unclassified path: ${file}`);
}

function dependencies(file, text, available) {
    const edges = new Set(), unresolved = [];
    function resolve(specifier, required = true, browser = false) {
        if (typeof specifier !== 'string') { unresolved.push(`dynamic dependency in ${file}`); return; }
        let target;
        const value = specifier.split(/[?#]/)[0];
        if (value.startsWith('/MyPalette/')) target = value.slice('/MyPalette/'.length).replace(/^preview\//, '');
        else if (/^\/(?:assets|data)\//.test(value)) target = `public${value}`;
        else if (value.startsWith('.')) target = path.posix.normalize(path.posix.join(browser ? '' : path.posix.dirname(file), value));
        else if (/^(?:assets|data)\//.test(value)) target = `public/${value}`;
        else if (value.startsWith('/src/')) target = value.slice(1);
        else if (file.endsWith('.css') && !/^[a-z]+:/i.test(value)) target = path.posix.normalize(path.posix.join(path.posix.dirname(file), value));
        else return; // Package imports are covered by package/lock configuration.
        if (/^(?:assets|data)\//.test(target)) target = `public/${target}`;
        if (target.startsWith('../')) {
            if (!target.includes('GameWorksOAK/')) unresolved.push(`external dependency ${target} in ${file}`);
            return; // Any common repository change widens selection.
        }
        const candidates = [target, `${target}.js`, `${target}.cjs`, `${target}.json`, `${target}/index.js`].filter(v => available.has(v));
        if (candidates.length === 1) edges.add(candidates[0]);
        else if (required) unresolved.push(`unresolved dependency ${target} in ${file}`);
    }
    if (/\.(?:js|cjs)$/.test(file)) {
        let ast;
        try { ast = parseAst(text, { allowReturnOutsideFunction: file.endsWith('.cjs') }); }
        catch (error) { throw Error(`blocked: cannot parse ${file}: ${error.message}`); }
        const urls = new Map();
        function findUrls(node) {
            if (!node || typeof node !== 'object') return;
            if (node.type === 'VariableDeclarator' && node.init?.type === 'NewExpression' && node.init.callee?.name === 'URL' && literal(node.init.arguments[0]) !== undefined)
                urls.set(node.id.name, literal(node.init.arguments[0]));
            for (const value of Object.values(node)) if (Array.isArray(value)) value.forEach(findUrls); else if (value && typeof value === 'object') findUrls(value);
        }
        findUrls(ast);
        const importValue = node => node?.type === 'MemberExpression' && node.property?.name === 'href' && urls.has(node.object?.name) ? urls.get(node.object.name) : literal(node);
        function visit(node, browser = false) {
            if (!node || typeof node !== 'object') return;
            if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type) && node.source) resolve(importValue(node.source), true, browser);
            if (node.type === 'CallExpression' && node.callee?.name === 'require') resolve(literal(node.arguments[0]));
            if (node.type === 'NewExpression' && node.callee?.name === 'URL') {
                const specifier = literal(node.arguments[0]);
                if (specifier !== undefined) resolve(specifier, false);
            }
            if (node.type === 'NewExpression' && ['Worker', 'SharedWorker'].includes(node.callee?.name) && node.arguments[0]?.type !== 'NewExpression')
                resolve(importValue(node.arguments[0]), true, browser);
            // Browser evaluation and file APIs can use literal paths without an import.
            if (node.type === 'Literal' && typeof node.value === 'string' && /^(?:\/MyPalette\/|(?:assets|data)\/)/.test(node.value)) resolve(node.value, false);
            const browserCall = node.type === 'CallExpression' && (['evaluate', 'evaluateHandle'].includes(node.callee?.property?.name) || node.callee?.name === 'evaluateSource');
            for (const [key, value] of Object.entries(node)) {
                if (Array.isArray(value)) value.forEach(child => visit(child, browser || browserCall && key === 'arguments' && /Function/.test(child?.type)));
                else if (value && typeof value === 'object') visit(value, browser);
            }
        }
        visit(ast);
    } else if (file.endsWith('.css')) {
        for (const match of text.matchAll(/(?:@import\s+(?:url\()?|url\()\s*['"]?([^\s'";)]+)['"]?/g)) {
            if (!/^(?:data:|https?:|#)/.test(match[1])) resolve(match[1]);
        }
    }
    return { edges, unresolved };
}
function literal(node) {
    if (node?.type === 'Literal') return node.value;
    if (node?.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0].value.cooked;
}

export function selectTests({ declarations, files, baseFiles = new Map(), changes = [], full = false, commonChanged = false }) {
    const available = new Set([...files.keys(), ...baseFiles.keys()]), reverse = new Map(), fallback = [];
    const add = (dependency, consumer) => {
        if (!reverse.has(dependency)) reverse.set(dependency, new Set());
        reverse.get(dependency).add(consumer);
    };
    const classifications = changes.map(file => ({ file, ...classifyPath(file) }));
    for (const d of declarations) {
        if (!Array.isArray(d.files) || !d.files.length) throw Error(`blocked: missing dependency declaration: ${d.testFile}`);
        for (const dependency of d.files) {
            checkPath(dependency);
            if (!available.has(dependency) && ![...available].some(file => file.startsWith(`${dependency}/`))) throw Error(`blocked: missing declared dependency: ${dependency}`);
            for (const file of available) if (file === dependency || file.startsWith(`${dependency}/`)) {
                add(file, d.testFile);
                if (d.source && dependency !== d.testFile) add(file, d.source);
            }
        }
        if (d.source) add(d.source, d.testFile);
        add(d.testFile, d.testFile);
    }
    for (const tree of [files, baseFiles]) for (const [file, text] of tree) {
        if (!/\.(?:js|cjs|css)$/.test(file)) continue;
        const parsed = dependencies(file, text, available);
        for (const dependency of parsed.edges) add(dependency, file);
        // Explicit files declare constructed dependencies; missing static imports remain uncertain.
        const owner = declarations.find(d => d.source === file || d.testFile === file);
        const covered = owner?.files.some(p => p !== owner.source && p !== owner.testFile);
        fallback.push(...parsed.unresolved.filter(reason => !covered || !reason.startsWith('dynamic dependency ')));
    }
    if (commonChanged) fallback.push('common repository changed or base unknown');
    for (const c of classifications) if (c.effect === 'full') fallback.push(`configuration changed: ${c.file}`);
    const reasons = new Map();
    for (const change of classifications.filter(c => c.effect !== 'none')) {
        const queue = [[change.file]], visited = new Set();
        while (queue.length) {
            const route = queue.shift(), file = route.at(-1);
            if (visited.has(file)) continue;
            visited.add(file);
            if (!reasons.has(file)) reasons.set(file, []);
            reasons.get(file).push({ change: change.file, path: route, condition: 'reverse-dependency' });
            for (const next of reverse.get(file) ?? []) queue.push([...route, next]);
        }
        if (change.effect === 'graph' && !declarations.some(d => visited.has(d.testFile))) fallback.push(`no proven test impact: ${change.file}`);
    }
    const widen = full || commonChanged || classifications.some(c => c.effect === 'full') || (classifications.some(c => c.effect !== 'none') && fallback.length > 0);
    const units = createFullPlan(declarations).map(unit => {
        if (!unit.selected) return { ...unit, reasons: [] };
        const always = unit.section === 'always' && unit.testFile.startsWith('tests/implementation/');
        const affected = reasons.get(unit.testFile) ?? [];
        const selected = Boolean(always || widen || affected.length);
        const conditions = always ? [{ condition: 'implementation-always' }] : full ? [{ condition: 'explicit-full' }] :
            widen ? [{ condition: 'conservative-full', detail: fallback }] : affected;
        return { ...unit, selected, status: selected ? 'planned' : 'not-selected', reasons: conditions,
            reason: selected ? conditions.map(c => c.condition).join(', ') : 'no affected dependency' };
    });
    return { units, classifications, fallback: [...new Set(fallback)] };
}
