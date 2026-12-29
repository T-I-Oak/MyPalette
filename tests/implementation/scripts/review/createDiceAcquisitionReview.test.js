import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'public', 'scripts/lib'],
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createDiceAcquisitionReview", "tmp_dice_acquisition_review.html", { markers: ["acquisition-mode","prepare-acquisition"] });
    },
});
