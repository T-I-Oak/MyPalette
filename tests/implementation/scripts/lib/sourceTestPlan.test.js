import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'scripts', 'tests', 'public/data'],
    async always(t) {
        const { inspectSourceTests } = await import('../../../../scripts/lib/sourceTestPlan.js');
        await t.test('real declarations match all product, verification, helper and public JSON sources once', async () => {
            const declarations = await inspectSourceTests();
            const inventory = [];
            for (const [directory, extension] of [['src', /\.js$/], ['scripts', /\.(js|cjs)$/], ['tests/helpers', /\.js$/], ['public/data', /\.json$/]]) {
                const sources = (await readdir(new URL(`../../../../${directory}/`, import.meta.url), { recursive: true }))
                    .filter(file => extension.test(file)).map(file => `${directory}/${file.replaceAll('\\', '/')}`);
                inventory.push(...sources);
            }
            assert.deepEqual(declarations.filter(item => item.source !== null).map(item => item.source).sort(), inventory.sort());
            assert.ok(declarations.every(item => item.always || item.changed));
        });
        const pairs = [
            ['src/example.js', 'tests/implementation/example.test.js'],
            ['scripts/lib/fullVerification.js', 'tests/implementation/scripts/lib/fullVerification.test.js'],
            ['scripts/command.cjs', 'tests/implementation/scripts/command.test.js'],
            ['tests/helpers/example.js', 'tests/implementation/tests/helpers/example.test.js'],
            ['public/data/project_info.json', 'tests/implementation/public/data/project_info.test.js'],
        ];
        const declarationText = (source, testFile) => `
            if (process.env.MYPALETTE_TEST_SECTION !== 'inspect') throw Error('Inspection executed test mode');
            export default ${JSON.stringify({ testFile, source, files: [source, testFile].filter(Boolean), always: true, changed: false })};`;
        async function fixture(t) {
            const directory = await mkdtemp(path.join(tmpdir(), 'palette-inspect-'));
            t.after(() => rm(directory, { recursive: true, force: true }));
            const put = async (file, text) => { const absolute = path.join(directory, file); await mkdir(path.dirname(absolute), { recursive: true }); await writeFile(absolute, text); };
            await put('package.json', '{"type":"module"}');
            for (const [source, testFile] of pairs) {
                await put(source, source.endsWith('.json') ? '{}' : "throw Error('Inspection imported a source');");
                await put(testFile, declarationText(source, testFile));
            }
            const requirement = 'tests/spec/rules_01_example.test.js';
            await put(requirement, declarationText(null, requirement));
            return { root: directory, put };
        }
        await t.test('independent filesystem fixture inspects metadata without importing sources', async t => {
            const f = await fixture(t), declarations = await inspectSourceTests(f);
            assert.deepEqual(declarations.map(d => d.source).filter(Boolean).sort(), pairs.map(([source]) => source).sort());
            assert.equal(declarations.filter(d => d.source === null).length, 1);
        });
        await t.test('deleted tests are blocked for product, JS/CJS verification, helper and JSON sources', async t => {
            const f = await fixture(t);
            for (const [source, testFile] of pairs) {
                const absolute = path.join(f.root, testFile), original = await readFile(absolute);
                await unlink(absolute);
                try { await assert.rejects(inspectSourceTests(f), error => error.message.startsWith('blocked:') && error.message.includes(source)); }
                finally { await writeFile(absolute, original); }
            }
        });
        await t.test('new unpaired sources cannot silently disappear from the plan', async t => {
            const f = await fixture(t);
            for (const source of ['src/added.js', 'scripts/added.cjs', 'tests/helpers/added.js', 'public/data/added.json']) {
                await f.put(source, '');
                try { await assert.rejects(inspectSourceTests(f), error => error.message.startsWith('blocked:') && error.message.includes(source)); }
                finally { await unlink(path.join(f.root, source)); }
            }
        });
        await t.test('empty, wrong or duplicate declarations and ambiguous JS/CJS names are blocked', async t => {
            const f = await fixture(t), [source, testFile] = pairs[0];
            await f.put(testFile, declarationText(source, testFile).replace('"always":true', '"always":false'));
            await assert.rejects(inspectSourceTests(f), /blocked: invalid section declaration/);
            await f.put(testFile, declarationText('scripts/command.cjs', testFile));
            await assert.rejects(inspectSourceTests(f), /blocked: invalid source\/test correspondence/);
            await f.put(testFile, declarationText(source, testFile));
            const duplicate = 'tests/implementation/duplicate.test.js';
            await f.put(duplicate, declarationText(source, duplicate));
            await assert.rejects(inspectSourceTests(f), /blocked: invalid source\/test correspondence/);
            await unlink(path.join(f.root, duplicate));
            await f.put('scripts/command.js', '');
            await assert.rejects(inspectSourceTests(f), /blocked: ambiguous matching test/);
        });
    },
    async changed(t) {
        // 対象ソース内の計算・状態・形式。外部との結合はalwaysで検証する。
        const { createFullPlan, reconcileSection } = await import('../../../../scripts/lib/sourceTestPlan.js');

        const declarations = [
            { testFile: 'tests/implementation/a.test.js', source: 'src/a.js', files: ['src/a.js'], always: true, changed: true },
            { testFile: 'tests/spec/b.test.js', source: null, files: ['tests/spec/b.test.js'], always: true, changed: false },
        ];

        await t.test('full plan selects existing sections once in file and section order', () => {
            const plan = createFullPlan([...declarations].reverse());
            assert.deepEqual(plan.map(({ testFile, section, selected }) => [testFile, section, selected]), [
                ['tests/implementation/a.test.js', 'always', true],
                ['tests/implementation/a.test.js', 'changed', true],
                ['tests/spec/b.test.js', 'always', true],
                ['tests/spec/b.test.js', 'changed', false],
            ]);
            assert.equal(plan.at(-1).reason, 'section absent');
            assert.throws(() => createFullPlan([...declarations, declarations[0]]), /Duplicate/);
        });

        await t.test('zero exit cannot hide missing invocation, incomplete reporting, empty or failed section', () => {
            const unit = { testFile: declarations[0].testFile, section: 'always' };
            const name = `${unit.testFile} [always]`;
            const report = { complete: true, tests: [{ name, nesting: 0, status: 'passed' }, { name: 'independent assertion', nesting: 1, status: 'passed' }] };
            assert.equal(reconcileSection(unit, report, 0).status, 'passed');
            for (const invalid of [null, { ...report, complete: false }, { ...report, tests: [] },
                { ...report, tests: [report.tests[0]] }, { ...report, tests: [...report.tests, report.tests[0]] },
                { ...report, tests: [report.tests[0], { ...report.tests[1], status: 'failed' }] }]) {
                assert.notEqual(reconcileSection(unit, invalid, 0).status, 'passed');
            }
            assert.equal(reconcileSection(unit, report, 1).status, 'failed');
        });
    },
});
