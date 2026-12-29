import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['dev-data/verification.json'],
    async changed(t) {
        const { validateEvidence } = await import('../../../../scripts/lib/verificationEvidence.js');
        await t.test('only selected responsibilities require evidence and self comparison cannot pass', () => {
            const input = { base: 'before', head: 'after', inputHash: 'input', environment: { browser: 'Edge' } };
            const requirement = { unit: 'test#changed', conditionId: 'comparison-1', kind: 'comparison' };
            const evidence = { ...requirement, ...input, status: 'passed', baselineCommit: 'before' };
            assert.doesNotThrow(() => validateEvidence([], [], input));
            assert.throws(() => validateEvidence([requirement], [], input), /blocked:/);
            assert.doesNotThrow(() => validateEvidence([requirement], [evidence], input));
            for (const change of [{ baselineCommit: 'after' }, { inputHash: 'other' }, { conditionId: 'other' }, { environment: { browser: 'Safari' } }, { status: 'failed' }])
                assert.throws(() => validateEvidence([requirement], [{ ...evidence, ...change }], input), /blocked:/);
        });
    },
    async always(t) {
        await t.test('saved results detect content, docs, index, HEAD, common and environment changes after execution', async t => {
            const { captureVerificationInputs, checkVerificationResult } = await import('../../../../scripts/lib/verificationEvidence.js');
            const directory = await mkdtemp(path.join(tmpdir(), 'palette-freshness-'));
            t.after(() => rm(directory, { recursive: true, force: true }));
            const root = path.join(directory, 'project'), common = path.join(directory, 'common');
            const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, stdio: 'pipe' });
            for (const repo of [root, common]) {
                await mkdir(repo); git(repo, 'init', '-b', 'master');
                git(repo, 'config', 'user.email', 'fixture@example.invalid'); git(repo, 'config', 'user.name', 'Fixture');
                await writeFile(path.join(repo, 'input.js'), 'before'); await writeFile(path.join(repo, 'package.json'), '{"type":"module"}');
                git(repo, 'add', '.'); git(repo, 'commit', '-m', 'base'); git(repo, 'checkout', '-b', 'feature');
            }
            assert.match((await captureVerificationInputs(root, common)).common.fallback, /not recorded/);
            const commonBase = git(common, 'rev-parse', 'HEAD').trim();
            git(root, 'checkout', 'master'); await mkdir(path.join(root, 'dev-data'));
            await writeFile(path.join(root, 'dev-data/verification.json'), JSON.stringify({ schemaVersion: 1, commonBase }));
            git(root, 'add', '.'); git(root, 'commit', '-m', 'record shared baseline');
            git(root, 'checkout', 'feature'); git(root, 'merge', '--ff-only', 'master');
            const env = { ...process.env }, resultFile = path.join(directory, 'result.json');
            const inputs = await captureVerificationInputs(root, common, env);
            assert.equal(inputs.common.baseCommit, commonBase); assert.equal(inputs.common.fallback, null);
            await writeFile(resultFile, JSON.stringify({ schemaVersion: 2, status: 'passed', inputs }));
            assert.equal((await checkVerificationResult(resultFile, { env })).status, 'passed');
            await writeFile(path.join(root, 'input.js'), 'after');
            assert.equal((await checkVerificationResult(resultFile, { env })).status, 'stale');
            git(root, 'add', 'input.js'); await writeFile(path.join(root, 'input.js'), 'before');
            const staged = await checkVerificationResult(resultFile, { env });
            assert.equal(staged.status, 'stale'); assert.equal(staged.originalStatus, 'passed');
            git(root, 'reset', '--', 'input.js');
            assert.equal((await checkVerificationResult(resultFile, { env })).status, 'passed');
            await writeFile(path.join(root, 'note.md'), 'new untracked input');
            assert.equal((await checkVerificationResult(resultFile, { env })).status, 'stale');
            await rm(path.join(root, 'note.md'));
            git(root, 'commit', '--allow-empty', '-m', 'new head');
            assert.equal((await checkVerificationResult(resultFile, { env })).status, 'stale');
            git(root, 'reset', '--soft', inputs.repository.head);
            assert.equal((await checkVerificationResult(resultFile, { env: { ...env, MYPALETTE_BROWSER_CHANNEL: 'other' } })).status, 'stale');
            await writeFile(path.join(common, 'input.js'), 'common change');
            assert.equal((await checkVerificationResult(resultFile, { env })).status, 'stale');
        });
        await t.test('実行入力を識別し、ソース・素材・テスト・共通部の変更を区別する', async t => {
            const { inputFingerprint } = await import('../../../../scripts/lib/verificationEvidence.js');
            const fixture = await mkdtemp(path.join(tmpdir(), 'palette-input-'));
            t.after(() => rm(fixture, { recursive: true, force: true }));
            const root = path.join(fixture, 'project'), common = path.join(fixture, 'common');
            for (const directory of ['src', 'public', 'scripts', 'tests', 'docs']) await mkdir(path.join(root, directory), { recursive: true });
            await mkdir(common);
            for (const file of ['package.json', 'package-lock.json', 'vite.config.js', 'index.html', 'dev.html']) await writeFile(path.join(root, file), 'fixture');
            await writeFile(path.join(common, 'library.js'), 'common');
            const baseline = await inputFingerprint(root, common);
            assert.equal(await inputFingerprint(root, common), baseline);
            for (const directory of ['src', 'public', 'scripts', 'tests']) {
                const file = path.join(root, directory, 'fixture.js'); await writeFile(file, 'changed');
                assert.notEqual(await inputFingerprint(root, common), baseline);
                await rm(file); assert.equal(await inputFingerprint(root, common), baseline);
            }
            await writeFile(path.join(root, 'docs', 'report.md'), 'report'); assert.equal(await inputFingerprint(root, common), baseline);
            await writeFile(path.join(common, 'library.js'), 'changed'); assert.notEqual(await inputFingerprint(root, common), baseline);
        });
    },
});
