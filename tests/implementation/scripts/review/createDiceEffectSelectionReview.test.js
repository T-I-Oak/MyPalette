import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'public', 'scripts/lib'],
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createDiceEffectSelectionReview", "tmp_dice_effect_selection_review.html", { markers: ["effect","prepare","effectBefore"] });
    },
});
