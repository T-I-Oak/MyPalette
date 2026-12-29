import assert from 'node:assert/strict';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'public', 'scripts/lib'],
    async always(t) {
        const { reviewGenerator, generateReview } = await import('../../../helpers/reviewGenerator.js');
        const entry = { entry: 'gallery', step: 0, width: 667, height: 375, language: 'ja', reducedMotion: 'reduce',
            insets: { top: 0, right: 44, bottom: 21, left: 44 } };
        const files = {
            'tmp_generator_evidence/report.json': JSON.stringify({ passed: true, version: 'fixture', browser: 'fixture', cases: [entry] }),
            'tmp_generator_evidence/gallery-step0-667-375.png': 'existence fixture; not device evidence',
        };
        await reviewGenerator(t, 'createGalleryZoomSafeAreaReview', 'tmp_gallery_zoom_safe_area_review.html', {
            args: ['tmp_generator_evidence'], files, markers: ['gallery-step0-667-375.png', 'vfixture', '667', '375'],
        });
        await t.test('失敗した検証記録とゲーム外のパスを拒否する', () => {
            assert.throws(() => generateReview('createGalleryZoomSafeAreaReview', { args: ['../outside'] }), /inside/);
            assert.throws(() => generateReview('createGalleryZoomSafeAreaReview', { args: ['tmp_generator_evidence'], files: {
                'tmp_generator_evidence/report.json': JSON.stringify({ passed: false }),
            } }), /passed screenshot report/);
        });
    },
});
