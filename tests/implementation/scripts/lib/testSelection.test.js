import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { selectTests } = await import('../../../../scripts/lib/testSelection.js');
        const declaration = (stem, extra = {}) => ({ source: `src/${stem}.js`, testFile: `tests/implementation/${stem}.test.js`,
            files: [`src/${stem}.js`, `tests/implementation/${stem}.test.js`], always: true, changed: true, ...extra });
        const declarations = [declaration('a'), declaration('b', { files: ['src/b.js', 'tests/implementation/b.test.js', 'src/a.js', 'public/assets'] }),
            declaration('unrelated'), declaration('spec', { source: null, testFile: 'tests/spec/rules.test.js', files: ['src/a.js', 'tests/spec/rules.test.js'] })];
        const fixture = extra => ({ declarations, changes: [], ...extra });
        const selected = (plan, section) => plan.units.filter(unit => unit.selected && unit.section === section).map(unit => unit.testFile).sort();
        await t.test('every always section runs with no changes, including requirements', () => {
            const plan = selectTests(fixture());
            assert.deepEqual(selected(plan, 'always'), declarations.map(d => d.testFile).sort());
            assert.deepEqual(selected(plan, 'changed'), []);
        });
        await t.test('a changed source selects only its own changed section, not importers or declared dependencies', () => {
            const plan = selectTests(fixture({ changes: ['src/a.js'], files: new Map([['src/b.js', "import './a.js';"]]) }));
            assert.deepEqual(selected(plan, 'changed'), ['tests/implementation/a.test.js']);
            assert.equal(selected(plan, 'always').length, 4);
            assert.deepEqual(plan.units.find(u => u.testFile.endsWith('/a.test.js') && u.section === 'changed').reasons.map(r => r.change), ['src/a.js']);
        });
        await t.test('test edits select only their own changed section, including requirements', () => {
            assert.deepEqual(selected(selectTests(fixture({ changes: ['tests/implementation/b.test.js'] })), 'changed'), ['tests/implementation/b.test.js']);
            assert.deepEqual(selected(selectTests(fixture({ changes: ['tests/spec/rules.test.js'] })), 'changed'), ['tests/spec/rules.test.js']);
        });
        await t.test('common state, CSS, assets, configuration, docs and unresolved dynamic code never widen changed', () => {
            const changes = ['src/style.css', 'public/assets/a.png', 'package.json', 'vite.config.js', 'index.html', '.github/workflows/deploy.yml', 'docs/planning/phase_note.md'];
            const plan = selectTests(fixture({ changes, commonChanged: true, files: new Map([['src/b.js', 'import(runtimeName);']]) }));
            assert.deepEqual(selected(plan, 'changed'), []);
            assert.equal(selected(plan, 'always').length, 4);
            assert.ok(plan.classifications.every(c => c.reason));
        });
        await t.test('script, helper and public JSON changes use their direct source correspondence', () => {
            for (const [source, testFile] of [['scripts/command.cjs', 'tests/implementation/scripts/command.test.js'],
                ['tests/helpers/example.js', 'tests/implementation/tests/helpers/example.test.js'], ['public/data/cards.json', 'tests/implementation/public/data/cards.test.js']]) {
                const d = { ...declaration('unused'), source, testFile, files: [] };
                assert.deepEqual(selected(selectTests({ declarations: [d], changes: [source] }), 'changed'), [testFile]);
            }
        });
        await t.test('rename old/new paths select the surviving new pair and record removal of the old pair', () => {
            const changes = ['src/old.js', 'tests/implementation/old.test.js', 'src/a.js', 'tests/implementation/a.test.js'];
            const plan = selectTests(fixture({ changes, removedPaths: changes.slice(0, 2) }));
            assert.deepEqual(selected(plan, 'changed'), ['tests/implementation/a.test.js']);
            assert.equal(plan.classifications.filter(c => c.reason === 'source and matching test removed').length, 1);
            assert.equal(plan.units.filter(u => u.selected && u.section === 'changed').length, 1);
        });
        await t.test('unclassified paths, missing correspondence and invalid declarations block even full', () => {
            for (const full of [false, true]) {
                for (const change of ['unknown.bin', '../outside', 'src/unpaired.js', 'tests/implementation/missing.test.js'])
                    assert.throws(() => selectTests(fixture({ full, changes: [change] })), /blocked:/);
                assert.throws(() => selectTests(fixture({ full, changes: ['src/old.js'], removedPaths: ['src/old.js'] })), /blocked:/);
                assert.throws(() => selectTests(fixture({ full, declarations: [{ ...declarations[0], testFile: 'tests/implementation/wrong.test.js' }] })), /blocked:/);
            }
        });
        await t.test('full selects every declared section once; absent sections stay absent', () => {
            const d = [...declarations, declaration('alwaysOnly', { changed: false })];
            const plan = selectTests({ declarations: d, changes: ['src/a.js', 'src/a.js'], full: true });
            assert.equal(selected(plan, 'always').length, 5); assert.equal(selected(plan, 'changed').length, 4);
            assert.equal(plan.units.filter(u => u.testFile.endsWith('/alwaysOnly.test.js') && u.section === 'changed' && u.selected).length, 0);
            const normal = selectTests({ declarations: d, changes: ['src/a.js'] });
            assert.ok(normal.units.filter(u => u.selected).every(u => plan.units.some(v => v.testFile === u.testFile && v.section === u.section && v.selected)));
        });
    },
});
