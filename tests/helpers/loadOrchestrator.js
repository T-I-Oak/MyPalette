import { readFile } from 'node:fs/promises';

let sequence = 0;
const modules = globalThis.__paletteTestModules = new Map();
const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

// Execute the production body unchanged, replacing only Vite's environment and
// import boundaries. No loader flags or dependencies beyond Node 22.12 are needed.
export async function loadOrchestrator(t, url, dependencies = {}) {
    const replacements = new Map();
    for (const [specifier, exports] of Object.entries(dependencies)) {
        const key = ++sequence;
        modules.set(key, exports);
        t.after(() => modules.delete(key));
        replacements.set(specifier, moduleUrl(Object.keys(exports).map(name =>
            `export const ${name} = globalThis.__paletteTestModules.get(${key}).${name};`).join('\n')));
    }
    let source = await readFile(url, 'utf8');
    source = source.replace(/import.meta.env/g, '({ DEV: true, BASE_URL: "/MyPalette/" })');
    source = source.replace(/(\bfrom\s*|\bimport\s*)(['"])(\.[^'"]+)\2/g, (_, prefix, quote, specifier) => {
        const resolved = replacements.get(specifier) ?? (specifier.endsWith('.css') ? moduleUrl('') : new URL(specifier, url).href);
        return `${prefix}${quote}${resolved}${quote}`;
    });
    return import(moduleUrl(`${source}\n// test instance ${++sequence}\n//# sourceURL=${url.href}`));
}

export function deferred() {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
}

export const flushTasks = () => new Promise(resolve => setImmediate(resolve));
