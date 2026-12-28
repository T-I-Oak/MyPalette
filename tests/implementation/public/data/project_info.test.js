import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

const source = new URL('../../../../public/data/project_info.json', import.meta.url);
export default defineSourceTests(import.meta.url, {
    files: ['public/assets'],
    async changed(t) {
        await t.test('正式URL・日英の案内・相対素材パスを持つ公開情報', async () => {
            const project = JSON.parse(await readFile(source, 'utf8'));
            assert.equal(project.button.url, 'https://t-i-oak.github.io/MyPalette/');
            for (const resource of [project.title, project.description, project.badge.content, project.button.content, ...project.tags])
                for (const language of ['ja', 'en']) assert.ok(resource['lang-store'][language].trim());
            assert.ok(['standard', 'text'].includes(project.logo.type)); assert.ok(['published', 'pending'].includes(project.button.type));
            for (const asset of [project.logo.path, project.image]) assert.ok(asset.startsWith('assets/') && !asset.includes('..'));
        });
    },
    async always(t) {
        await t.test('参照する素材が公開ディレクトリに存在する', async () => {
            const project = JSON.parse(await readFile(source, 'utf8'));
            for (const asset of [project.logo.path, project.image]) assert.ok((await stat(new URL('../../../../public/' + asset, import.meta.url))).isFile());
        });
    },
});
