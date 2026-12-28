import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t, context) {
        await t.test('certificate connects card ID, fixed title and atelier signature', async t => {
            const { openSourcePage } = await import('../../helpers/sourcePage.js');
            const { page } = await openSourcePage(t, context);
            const result = await page.evaluate(async () => {
                const { paintingCertificate } = await import('./src/game/paintingCertificate.js');
                const certificate = paintingCertificate('A01'); document.body.append(certificate);
                return [...certificate.children].map(node => node.textContent);
            });
            assert.deepEqual(result, ['A01', 'レモンのある静物', 'Atelier My Palette']);
        });
    },
});
