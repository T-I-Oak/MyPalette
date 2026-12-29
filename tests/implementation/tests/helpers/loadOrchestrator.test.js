import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { defineSourceTests } from "../../../helpers/sourceTests.js";

export default defineSourceTests(import.meta.url, { files: ['package.json', 'package-lock.json'], async always(t) {
const { loadOrchestrator } = await import("../../../helpers/loadOrchestrator.js");
await t.test('loader replaces declared import boundaries while preserving literals, product body and source file', async t => {
            const directory = await mkdtemp(new URL("../../../../tmp_loader-", import.meta.url));
            t.after(() => rm(directory, { recursive: true, force: true }));
            const { pathToFileURL } = await import('node:url');
            const url = pathToFileURL(directory + '/subject.js');
            await writeFile(directory + '/real.js', 'export const actual = 7;');
            const source = `
                import replacement from './boundary.js';
                import './theme.css';
                export { actual } from './real.js';
                export const literal = 'import.meta.env and from "./boundary.js"';
                export const base = import.meta.env.BASE_URL;
                export const location = import.meta.url;
                export async function read() { return (await import('./boundary.js')).default.value + replacement.value; }
            `;
            await writeFile(url, source);
            const result = await loadOrchestrator(t, url, { './boundary.js': { default: { value: 21 } } });
            assert.equal(result.actual, 7); assert.equal(result.literal, 'import.meta.env and from "./boundary.js"');
            assert.equal(result.base, '/MyPalette/'); assert.equal(result.location, url.href);
            assert.equal(await result.read(), 42); assert.equal(await readFile(url, 'utf8'), source);
        });
} });
