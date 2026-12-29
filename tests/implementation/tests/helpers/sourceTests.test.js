import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { defineSourceTests } from "../../../helpers/sourceTests.js";

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const api = new URL("../../../helpers/sourceTests.js", import.meta.url).href;
        const target = new URL("../../game/recordsScreen.test.js", import.meta.url).href;
        function run(mode, declaration, moduleUrl = target) {
            return spawnSync(process.execPath, ['--input-type=module', '-e', `
                import { defineSourceTests } from ${JSON.stringify(api)};
                const metadata = defineSourceTests(${JSON.stringify(moduleUrl)}, ${declaration});
                console.log('DECLARATION:' + JSON.stringify(metadata));
            `], { encoding: 'utf8', env: { ...process.env, MYPALETTE_TEST_SECTION: mode }, timeout: 10000 });
        }
        const declaration = `{
            files: ['src/game/recordsScreen.css'],
            async always(t) { await t.test('logic', () => console.log('CALLED:always')); },
            async changed(t) { await t.test('browser', () => console.log('CALLED:changed')); }
        }`;

        await t.test('inspect resolves declaration without calling or registering tests', () => {
            const result = run('inspect', declaration);
            assert.equal(result.status, 0, result.stderr);
            assert.doesNotMatch(result.stdout, /CALLED:|# Subtest/);
            const metadata = JSON.parse(result.stdout.match(/DECLARATION:(.*)/)[1]);
            assert.deepEqual(metadata, {
                testFile: 'tests/implementation/game/recordsScreen.test.js',
                source: 'src/game/recordsScreen.js',
                files: ['src/game/recordsScreen.js', 'tests/implementation/game/recordsScreen.test.js', 'src/game/recordsScreen.css'],
                always: true, changed: true,
            });
        });

        for (const [mode, expected] of [['always', ['always']], ['changed', ['changed']], ['all', ['always', 'changed']]]) {
            await t.test(`${mode} calls each selected section exactly once`, () => {
                const result = run(mode, declaration);
                assert.equal(result.status, 0, result.stderr);
                assert.deepEqual([...result.stdout.matchAll(/CALLED:(always|changed)/g)].map(match => match[1]), expected);
            });
        }

        for (const invalid of [
            '{}', '{ always: true }', '{ always() {}, changed: false }',
            '{ always() {}, browser() {} }', '{ always() {}, files: "src" }',
            '{ always() {}, files: [null] }', '{ always() {}, files: ["../GameWorksOAK"] }',
            '{ always() {}, files: ["src/missing.js"] }', '{ always() {}, files: ["/src"] }',
            '{ always() {}, files: ["src/../src"] }',
        ]) {
            await t.test(`invalid declaration is blocked: ${invalid}`, () => {
                const result = run('inspect', invalid);
                assert.notEqual(result.status, 0);
                assert.match(result.stderr, /blocked/);
            });
        }
        await t.test('unknown mode is blocked and callback failures propagate', () => {
            assert.notEqual(run('browser', declaration).status, 0);
            assert.notEqual(run('always', '{ async always() { throw Error("assertion failure"); } }').status, 0);
        });
        await t.test('requirements have no source and their changed section needs no dependency files', () => {
            const spec = new URL("../../../spec/rules_01_day_start.test.js", import.meta.url).href;
            const result = run('inspect', '{ always() {} }', spec);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(JSON.parse(result.stdout.match(/DECLARATION:(.*)/)[1]).source, null);
            const changed = run('inspect', '{ changed() {} }', spec);
            assert.equal(changed.status, 0, changed.stderr);
            assert.deepEqual(JSON.parse(changed.stdout.match(/DECLARATION:(.*)/)[1]).files, ['tests/spec/rules_01_day_start.test.js']);
        });
        await t.test('helper and public JSON tests resolve their own source files', () => {
            for (const [url, expected] of [[import.meta.url, 'tests/helpers/sourceTests.js'],
                [new URL('../../public/data/project_info.test.js', import.meta.url).href, 'public/data/project_info.json']]) {
                const result = run('inspect', '{ changed() {} }', url);
                assert.equal(result.status, 0, result.stderr);
                assert.equal(JSON.parse(result.stdout.match(/DECLARATION:(.*)/)[1]).source, expected);
            }
        });
    },
});
