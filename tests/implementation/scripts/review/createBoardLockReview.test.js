import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createBoardLockReview", "dev_board_lock_review.html", { markers: ["mountGame","createLayoutScreen"] });
    },
});
