import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    files: ['src', 'public', 'scripts/lib'],
    async always(t) {
        const { reviewGenerator } = await import('../../../helpers/reviewGenerator.js');
        await reviewGenerator(t, "createResultJournalReview", "tmp_result_journal_review.html", { markers: ["journal","initializeAppVersion"] });
    },
});
