import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rename, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { collectGitChanges } = await import('../../../../scripts/lib/gitChanges.js');
        async function fixture(t) {
            const root = await mkdtemp(path.join(tmpdir(), 'palette-git-'));
            t.after(() => rm(root, { recursive: true, force: true }));
            const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
            const put = async (file, content) => { await mkdir(path.dirname(path.join(root, file)), { recursive: true }); await writeFile(path.join(root, file), content); };
            git('init', '-b', 'master'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'Fixture');
            await put('src/空 白.js', 'original'); await put('src/deleted.js', 'delete');
            git('add', '.'); git('commit', '-m', 'base'); git('checkout', '-b', 'feature');
            return { root, git, put };
        }
        await t.test('empty changes differ from missing base and failed Git access', async t => {
            const f = await fixture(t);
            const result = await collectGitChanges(f);
            assert.deepEqual(result.changes, []); assert.equal(result.base, result.head);
            await assert.rejects(collectGitChanges({ ...f, baseRef: 'missing' }), /blocked:/);
            await assert.rejects(collectGitChanges({ root: path.join(f.root, 'missing') }), /blocked:/);
        });
        await t.test('cumulative, stage, worktree, untracked and both rename paths retain their states', async t => {
            const f = await fixture(t);
            await f.put('src/committed.js', 'commit'); f.git('add', '.'); f.git('commit', '-m', 'change');
            await rename(path.join(f.root, 'src/空 白.js'), path.join(f.root, 'src/新 名前.js'));
            f.git('add', '-A');
            await f.put('src/新 名前.js', 'worktree'); await f.put('src/未 追跡.js', 'untracked');
            await rm(path.join(f.root, 'src/deleted.js'));
            const result = await collectGitChanges(f);
            assert.ok(result.changes.some(c => c.layer === 'branch' && c.paths.includes('src/committed.js')));
            assert.ok(result.changes.some(c => c.layer === 'index' && c.status.startsWith('R') && c.paths.join('|') === 'src/空 白.js|src/新 名前.js'));
            assert.ok(result.changes.some(c => c.layer === 'worktree' && c.paths.includes('src/新 名前.js')));
            assert.ok(result.changes.some(c => c.status === 'D' && c.paths.includes('src/deleted.js')));
            assert.ok(result.changes.some(c => c.layer === 'untracked' && c.paths.includes('src/未 追跡.js')));
            assert.ok(result.paths.includes('src/空 白.js')); assert.ok(result.paths.includes('src/新 名前.js'));
            assert.ok(result.presentFiles.includes('src/新 名前.js'));
            assert.equal(result.presentFiles.includes('src/deleted.js'), false);
        });
        await t.test('unmerged index is blocked', async t => {
            const f = await fixture(t);
            await f.put('src/空 白.js', 'feature'); f.git('add', '.'); f.git('commit', '-m', 'feature');
            f.git('checkout', 'master'); await f.put('src/空 白.js', 'master'); f.git('add', '.'); f.git('commit', '-m', 'master');
            assert.throws(() => f.git('merge', 'feature'));
            await assert.rejects(collectGitChanges(f), /blocked:.*unmerged/);
        });
        await t.test('a real small Git project selects only the changed source while every always remains', async t => {
            const { inspectSourceTests } = await import('../../../../scripts/lib/sourceTestPlan.js');
            const { selectTests } = await import('../../../../scripts/lib/testSelection.js');
            const f = await fixture(t); f.git('checkout', 'master');
            await f.put('package.json', '{"type":"module"}');
            await f.put('src/空 白.js', 'export const value = 1;');
            await f.put('src/deleted.js', 'export const unrelated = 1;');
            await f.put('src/entry.js', "export { value } from './空 白.js';");
            for (const directory of ['scripts', 'tests/helpers', 'public/data']) await mkdir(path.join(f.root, directory), { recursive: true });
            for (const stem of ['空 白', 'deleted', 'entry', 'spec']) {
                const source = stem === 'spec' ? null : `src/${stem}.js`;
                const testFile = stem === 'spec' ? 'tests/spec/rules.test.js' : `tests/implementation/${stem}.test.js`;
                await f.put(testFile, `${stem === 'spec' ? "import '../../src/entry.js';" : ''} export default ${JSON.stringify({ source, testFile, files: [source, testFile].filter(Boolean), always: true, changed: true })};`);
            }
            f.git('add', '.'); f.git('commit', '-m', 'known fixture'); f.git('checkout', 'feature'); f.git('merge', '--ff-only', 'master');
            await f.put('src/空 白.js', 'export const value = 2;'); f.git('add', '.'); f.git('commit', '-m', 'cumulative leaf change');
            const state = await collectGitChanges(f);
            const input = { declarations: await inspectSourceTests(f), changes: state.paths,
                removedPaths: state.paths.filter(file => !state.presentFiles.includes(file)) };
            const plan = selectTests(input);
            assert.deepEqual(plan.units.filter(unit => unit.selected && unit.section === 'changed').map(unit => unit.testFile).sort(), [
                'tests/implementation/空 白.test.js',
            ]);
            const full = selectTests({ ...input, full: true });
            assert.equal(full.units.filter(unit => unit.selected).length, 8);
            assert.equal(plan.units.filter(unit => unit.selected).length, 5);
        });
        await t.test('common snapshots need HEAD and local state without a selection baseline', async t => {
            const f = await fixture(t);
            f.git('branch', '-D', 'master');
            const result = await collectGitChanges({ ...f, baseRef: null });
            assert.equal(result.base, null); assert.equal(result.baseCommit, null); assert.ok(result.head);
            await f.put('src/common.js', 'new common file');
            const updated = await collectGitChanges({ ...f, baseRef: null });
            assert.notEqual(updated.contentHash, result.contentHash);
            assert.deepEqual(updated.paths, ['src/common.js']);
            await assert.rejects(collectGitChanges({ root: path.join(f.root, 'absent'), baseRef: null }), /blocked:/);
        });
    },
});
