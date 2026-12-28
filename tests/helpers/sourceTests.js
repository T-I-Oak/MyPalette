import test from 'node:test';
import path from 'node:path';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const relative = file => path.relative(root, file).replaceAll('\\', '/');
const blocked = message => { throw Error(`blocked: ${message}`); };

function checkedPath(value) {
    if (typeof value !== 'string' || !value || value.includes('\\') ||
        path.isAbsolute(value) || value.split('/').some(part => !part || part === '..' || part === '.')) {
        blocked(`Invalid repository path: ${String(value)}`);
    }
    const absolute = path.resolve(root, value);
    if (!existsSync(absolute)) blocked(`Missing file or directory: ${value}`);
    const resolved = relative(realpathSync(absolute));
    if (resolved.startsWith('../') || path.isAbsolute(resolved)) blocked(`Outside repository: ${value}`);
    return value;
}

function sourceFor(testFile) {
    if (/^tests\/spec\/[^/]+\.test\.js$/.test(testFile)) return null;
    const match = /^tests\/implementation\/(.+)\.test\.js$/.exec(testFile);
    if (!match) blocked(`Unsupported test location: ${testFile}`);
    const stem = match[1];
    const candidates = stem.startsWith('scripts/') ? [`${stem}.js`, `${stem}.cjs`] :
        stem.startsWith('tests/helpers/') ? [`${stem}.js`] :
        stem.startsWith('public/data/') ? [`${stem}.json`] : [`src/${stem}.js`];
    const found = candidates.filter(file => existsSync(path.join(root, file)));
    if (found.length !== 1) blocked(`Expected one source for ${testFile}: ${found.join(', ')}`);
    return checkedPath(found[0]);
}

export function defineSourceTests(moduleUrl, declaration) {
    const url = new URL(moduleUrl);
    if (url.protocol !== 'file:' || url.search || url.hash) blocked('moduleUrl must be import.meta.url');
    const testFile = checkedPath(relative(fileURLToPath(url)));
    if (!statSync(path.join(root, testFile)).isFile()) blocked('Test must be a file');
    const source = sourceFor(testFile);
    if (!declaration || typeof declaration !== 'object' || Array.isArray(declaration)) blocked('Expected declaration object');
    for (const key of Object.keys(declaration)) {
        if (!['files', 'always', 'changed'].includes(key)) blocked(`Unknown declaration key: ${key}`);
    }
    for (const section of ['always', 'changed']) {
        if (Object.hasOwn(declaration, section) && typeof declaration[section] !== 'function') blocked(`Invalid ${section} callback`);
    }
    if (!declaration.always && !declaration.changed) blocked('At least one section is required');
    const files = Object.hasOwn(declaration, 'files') ? declaration.files : [];
    if (!Array.isArray(files)) blocked('files must be an array');
    files.forEach(checkedPath);
    if (!source && declaration.changed && !files.length) blocked('Requirements with changed must declare files');
    const metadata = Object.freeze({ testFile, source,
        files: Object.freeze([...new Set([source, testFile, ...files].filter(Boolean))]),
        always: Boolean(declaration.always), changed: Boolean(declaration.changed) });
    const mode = process.env.MYPALETTE_TEST_SECTION ?? 'always';
    if (!['inspect', 'always', 'changed', 'all'].includes(mode)) blocked(`Unknown MYPALETTE_TEST_SECTION: ${mode}`);
    if (mode !== 'inspect') {
        for (const section of ['always', 'changed']) {
            if (!metadata[section] || (mode !== 'all' && mode !== section)) continue;
            test(`${testFile} [${section}]`, async t => {
                let resources;
                const context = {
                    async openPage(owner, options) {
                        resources ??= import('../../scripts/lib/sourceTestContext.js').then(({ createSourceTestContext }) => createSourceTestContext());
                        return (await resources).openPage(owner, options);
                    },
                    async serveBuiltAssets(page, options) {
                        if (!resources) throw Error('openPage must precede serveBuiltAssets');
                        return (await resources).serveBuiltAssets(page, options);
                    },
                };
                t.after(async () => { if (resources) await (await resources).close(); });
                await declaration[section](t, context);
            });
        }
    }
    return metadata;
}
