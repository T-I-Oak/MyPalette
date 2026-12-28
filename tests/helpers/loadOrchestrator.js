import { readFile } from 'node:fs/promises';
import { parseAst } from 'rollup/parseAst';

let sequence = 0;
const modules = globalThis.__paletteTestModules = new Map();
const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

// Parse syntax so import-like text in strings/comments cannot change the product body.
export async function loadOrchestrator(t, url, dependencies = {}) {
    const replacements = new Map();
    for (const [specifier, exports] of Object.entries(dependencies)) {
        const key = ++sequence;
        modules.set(key, exports);
        t.after(() => modules.delete(key));
        replacements.set(specifier, moduleUrl(Object.keys(exports).map((name, index) =>
            `const value${index} = globalThis.__paletteTestModules.get(${key})[${JSON.stringify(name)}]; export { value${index} as ${name} };`).join('\n')));
    }
    let source = await readFile(url, 'utf8');
    const edits = [];
    function rewriteImport(node) {
        if (node?.type !== 'Literal' || typeof node.value !== 'string') throw Error('Computed imports are not supported by loadOrchestrator');
        const specifier = node.value;
        const resolved = replacements.get(specifier) ?? (specifier.startsWith('.') ?
            specifier.endsWith('.css') ? moduleUrl('') : new URL(specifier, url).href : specifier);
        edits.push({ start: node.start, end: node.end, value: JSON.stringify(resolved) });
    }
    function visit(node) {
        if (!node || typeof node !== 'object') return;
        if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type) && node.source) rewriteImport(node.source);
        if (node.type === 'MemberExpression' && node.object.type === 'MetaProperty' &&
            node.object.meta.name === 'import' && node.object.property.name === 'meta') {
            if (node.property.name === 'env') edits.push({ start: node.start, end: node.end, value: '({ DEV: true, BASE_URL: "/MyPalette/" })' });
            if (node.property.name === 'url') edits.push({ start: node.start, end: node.end, value: JSON.stringify(url.href) });
        }
        for (const value of Object.values(node)) {
            if (Array.isArray(value)) value.forEach(visit);
            else if (value && typeof value === 'object') visit(value);
        }
    }
    visit(parseAst(source));
    for (const edit of edits.sort((a, b) => b.start - a.start)) source = source.slice(0, edit.start) + edit.value + source.slice(edit.end);
    return import(moduleUrl(`${source}\n// test instance ${++sequence}\n//# sourceURL=${url.href}`));
}

export function deferred() {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
}

export const flushTasks = () => new Promise(resolve => setImmediate(resolve));
