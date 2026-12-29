import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'public', 'scripts/lib'],
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createIconPressReview", "tmp_icon_press_review.html", { markers: ["changeSpecialFace","fame1","playEffects"] });
    },
});
