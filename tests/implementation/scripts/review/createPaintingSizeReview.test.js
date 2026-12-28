import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createPaintingSizeReview", "tmp_painting_size_review.html", { markers: ["painting","createLayoutScreen"] });
    },
});
