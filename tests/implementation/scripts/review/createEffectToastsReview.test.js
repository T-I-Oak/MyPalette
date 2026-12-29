import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'public', 'scripts/lib'],
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createEffectToastsReview", "tmp_effect_toasts_review.html", { markers: ["mode","initializeAppVersion"] });
    },
});
