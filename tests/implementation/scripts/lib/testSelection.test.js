import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async changed(t) {
        const { selectTests } = await import('../../../../scripts/lib/testSelection.js');
        const declaration = (stem, extra = {}) => ({ source: `src/${stem}.js`, testFile: `tests/implementation/${stem}.test.js`,
            files: [`src/${stem}.js`, `tests/implementation/${stem}.test.js`], always: true, changed: true, ...extra });
        function fixture() {
            const declarations = [declaration('leaf'), declaration('middle'), declaration('entry'), declaration('unrelated'),
                declaration('spec', { source: null, testFile: 'tests/spec/rules.test.js', files: ['tests/spec/rules.test.js'] })];
            const files = new Map([
                ['src/leaf.js', 'export const value = 1;'],
                ['src/middle.js', "export { value } from './leaf.js'; import './style.css';"],
                ['src/entry.js', "import './middle.js'; new Worker(new URL('./worker.js', import.meta.url));"],
                ['src/worker.js', "import './leaf.js';"],
                ['src/unrelated.js', 'export const value = 9;'],
                ['src/style.css', '@import "./more.css";'], ['src/more.css', '.a{background:url(../public/assets/a.png)}'],
                ['public/assets/a.png', 'image'],
                ['tests/spec/rules.test.js', "import '../../src/entry.js';"],
            ]);
            for (const d of declarations) if (!files.has(d.testFile)) files.set(d.testFile, '// fixture');
            return { declarations, files, baseFiles: new Map(), changes: [] };
        }
        const changed = plan => plan.units.filter(u => u.selected && u.section === 'changed').map(u => u.testFile).sort();
        await t.test('reverse import/export, Worker, CSS imports and assets select independent expected transitive dependents', () => {
            const f = fixture();
            assert.deepEqual(changed(selectTests({ ...f, changes: ['src/leaf.js'] })), [
                'tests/implementation/entry.test.js', 'tests/implementation/leaf.test.js', 'tests/implementation/middle.test.js', 'tests/spec/rules.test.js',
            ]);
            assert.deepEqual(changed(selectTests({ ...f, changes: ['public/assets/a.png'] })), [
                'tests/implementation/entry.test.js', 'tests/implementation/middle.test.js', 'tests/spec/rules.test.js',
            ]);
            assert.ok(selectTests({ ...f, changes: ['src/leaf.js'] }).units.find(u => u.testFile.endsWith('/entry.test.js') && u.section === 'changed').reasons.some(r => r.path.includes('src/middle.js')));
        });
        await t.test('empty changes run every implementation always but only affected spec sections', () => {
            const f = fixture(), plan = selectTests(f);
            assert.deepEqual(changed(plan), []);
            assert.equal(plan.units.filter(u => u.selected).length, 4);
            assert.ok(plan.units.filter(u => u.selected).every(u => u.section === 'always' && !u.testFile.startsWith('tests/spec/')));
        });
        await t.test('base edges preserve deleted and renamed dependencies, cycles terminate and test edits affect their declaration', () => {
            const f = fixture(); f.baseFiles.set('src/middle.js', "import './gone.js';");
            f.baseFiles.set('src/gone.js', "import './middle.js';");
            assert.ok(changed(selectTests({ ...f, changes: ['src/gone.js'] })).includes('tests/implementation/entry.test.js'));
            assert.deepEqual(changed(selectTests({ ...f, changes: ['tests/implementation/unrelated.test.js'] })), ['tests/implementation/unrelated.test.js']);
        });
        await t.test('explicit directory edges and absolute browser imports participate in requirements selection', () => {
            const f = fixture(); f.declarations[3].files.push('public/assets');
            f.files.set('tests/spec/rules.test.js', "import('/MyPalette/src/unrelated.js');");
            assert.ok(changed(selectTests({ ...f, changes: ['public/assets/a.png'] })).includes('tests/implementation/unrelated.test.js'));
            assert.ok(changed(selectTests({ ...f, changes: ['src/unrelated.js'] })).includes('tests/spec/rules.test.js'));
        });
        await t.test('root-relative public CSS URLs are resolved without an unnecessary full fallback', () => {
            const f = fixture(); f.files.set('src/style.css', '.a{background:url("/assets/a.png")}');
            const plan = selectTests({ ...f, changes: ['public/assets/a.png'] });
            assert.deepEqual(plan.fallback, []);
            assert.deepEqual(changed(plan), ['tests/implementation/entry.test.js', 'tests/implementation/middle.test.js', 'tests/spec/rules.test.js']);
        });
        await t.test('unclassified paths and bad declarations block even full; config and shared uncertainty widen to full', () => {
            const f = fixture();
            assert.throws(() => selectTests({ ...f, full: true, changes: ['unknown.bin'] }), /blocked: unclassified/);
            assert.throws(() => selectTests({ ...f, declarations: [{ ...f.declarations[0], files: ['../outside'] }] }), /blocked:/);
            assert.equal(changed(selectTests({ ...f, changes: ['package.json'] })).length, 5);
            assert.equal(changed(selectTests({ ...f, commonChanged: true })).length, 5);
            assert.deepEqual(changed(selectTests({ ...f, changes: ['docs/planning/phase_example.md'] })), []);
        });
        await t.test('full is a superset; dynamic unresolved inputs conservatively widen with a recorded reason', () => {
            const f = fixture(); f.files.set('src/entry.js', 'import(runtimeName);');
            const plan = selectTests({ ...f, changes: ['src/leaf.js'] });
            assert.equal(changed(plan).length, 5); assert.match(plan.fallback.join(' '), /dynamic/);
            const full = selectTests({ ...f, full: true });
            assert.ok(plan.units.filter(u => u.selected).every(u => full.units.some(v => v.testFile === u.testFile && v.section === u.section && v.selected)));
        });
    },
});
