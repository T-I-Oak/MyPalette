import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['index.html', 'src', 'public', 'vite.config.js', 'package.json', 'package-lock.json'],

    async always(t, context) {
        for (const base of ['/MyPalette/', '/MyPalette/preview/']) await t.test('03 公開baseで起動素材を解決し、正式な案内URLを保持する ' + base, async t => {
            const { page } = await context.openPage(t), errors = []; page.on('pageerror', e => errors.push(e.message));
            const url = await context.serveBuiltAssets(page, { base }); await page.goto(url);
            await page.getByRole('button', { name: 'ゲーム開始', exact: true }).waitFor();
            await page.waitForFunction(() => document.querySelector('.TitleSign img')?.naturalWidth > 0);
            const actual = await page.evaluate(async () => {
                const project = await (await fetch('data/project_info.json')).json();
                const thumbnail = await fetch(project.image); return { formal: project.button.url, asset: thumbnail.ok, version: document.querySelector('.TitleMetadata').textContent };
            });
            assert.equal(actual.formal, 'https://t-i-oak.github.io/MyPalette/'); assert.equal(actual.asset, true);
            const { readFile } = await import('node:fs/promises'); const { version } = JSON.parse(await readFile(new URL('../../package.json', import.meta.url), 'utf8'));
            assert.ok(actual.version.includes('v' + version)); assert.deepEqual(errors, []);
        });
    }
});
