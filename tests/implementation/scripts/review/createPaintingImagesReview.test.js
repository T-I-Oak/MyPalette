import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createPaintingImagesReview", "tmp_painting_images_review.html", { markers: ["painting-prepare","image"] });
    },
});
