import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { inspectSourceTests } = await import('../../../../scripts/lib/sourceTestPlan.js');
        await t.test('real declarations inspect without running cases and match every product JavaScript source once', async () => {
            const { readdir } = await import('node:fs/promises');
            const declarations = await inspectSourceTests();
            const sources = (await readdir(new URL('../../../../src/', import.meta.url), { recursive: true }))
                .filter(file => file.endsWith('.js')).map(file => `src/${file.replaceAll('\\', '/')}`).sort();
            assert.deepEqual(declarations.filter(item => item.source?.startsWith('src/')).map(item => item.source).sort(), sources);
            assert.ok(declarations.length > sources.length);
            assert.ok(declarations.every(item => item.always || item.changed));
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
