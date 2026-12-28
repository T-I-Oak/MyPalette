import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { parseAst } from 'rollup/parseAst';

const root = fileURLToPath(new URL('../../', import.meta.url));

// Tests a generator's file boundary without starting the game embedded in its output.
export function generateReview(generator, { args = [], files = {} } = {}) {
    if (!/^create[A-Za-z0-9]+Review$/.test(generator)) throw Error('Invalid review generator');
    const inputs = new Map(Object.entries(files).map(([name, content]) => [path.resolve(root, name), Buffer.from(content)]));
    const outputs = new Map(), modules = new Map(), logs = [];
    function checked(file) {
        const absolute = path.resolve(root, file), relative = path.relative(root, absolute);
        if (relative.startsWith('..') || path.isAbsolute(relative)) throw Error('Generator file must stay in the repository');
        return absolute;
    }
    const fs = {
        readFileSync(file, encoding) {
            const absolute = checked(file), content = outputs.get(absolute) ?? inputs.get(absolute) ?? readFileSync(absolute);
            return encoding ? content.toString(typeof encoding === 'string' ? encoding : encoding.encoding) : content;
        },
        existsSync(file) { const absolute = checked(file); return outputs.has(absolute) || inputs.has(absolute) || existsSync(absolute); },
        writeFileSync(file, content) { outputs.set(checked(file), Buffer.from(content)); },
    };
    function load(filename) {
        if (modules.has(filename)) return modules.get(filename).exports;
        const module = { exports: {} }, nativeRequire = createRequire(filename); modules.set(filename, module);
        function require(specifier) {
            if (specifier === 'node:fs' || specifier === 'fs') return fs;
            const resolved = nativeRequire.resolve(specifier);
            if (resolved.endsWith('.cjs') && resolved.startsWith(path.join(root, 'scripts') + path.sep)) return load(resolved);
            return nativeRequire(specifier);
        }
        const environment = { module, exports: module.exports, require, __filename: filename, __dirname: path.dirname(filename), Buffer,
            process: { argv: [process.execPath, filename, ...args], cwd: () => root, env: { ...process.env } },
            console: { log: (...values) => logs.push(values.join(' ')) } };
        new vm.Script(readFileSync(filename, 'utf8'), { filename }).runInNewContext(environment, { timeout: 2000 });
        return module.exports;
    }
    load(path.join(root, 'scripts/review', generator + '.cjs'));
    return { outputs: new Map([...outputs].map(([file, value]) => [path.relative(root, file).replaceAll('\\', '/'), value.toString('utf8')])), logs };
}

export async function reviewGenerator(t, generator, document, { markers = [], ...options } = {}) {
    await t.test('生成先・操作部品・出力JavaScriptの構文', () => {
        const { outputs } = generateReview(generator, options), html = outputs.get(document);
        assert.ok(html, 'expected document must be written: ' + document);
        assert.match(html, /<!doctype html>/i);
        const text = [...outputs.values()].join('\n');
        for (const marker of markers) assert.ok(text.includes(marker), 'required output marker: ' + marker);
        let modules = 0;
        for (const [file, content] of outputs) {
            if (file.endsWith('.js')) { parseAst(content); modules++; }
            if (file.endsWith('.html')) for (const [, attributes, source] of content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
                if (!/\bsrc\s*=/.test(attributes) && source.trim()) { parseAst(source); modules++; }
            }
        }
        assert.ok(modules > 0, 'generated page must include executable code');
    });
}
