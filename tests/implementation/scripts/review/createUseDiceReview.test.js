import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createUseDiceReview", "tmp_use_dice_review.html", { markers: ["useDie","prepare"] });
    },
});
