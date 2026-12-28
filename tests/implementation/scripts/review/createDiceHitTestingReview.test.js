import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createDiceHitTestingReview", "tmp_dice_hit_testing_review.html", { markers: ["DiceScene","DICE-01","reset","expand","scale"] });
    },
});
