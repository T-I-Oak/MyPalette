import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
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
