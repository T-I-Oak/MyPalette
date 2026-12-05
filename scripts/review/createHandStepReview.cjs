const fs = require('node:fs');
const { handStepReviewFixture } = require('../lib/handStepReviewFixture.cjs');
fs.writeFileSync('tmp_hand_step_review.html', handStepReviewFixture());
console.log('tmp_hand_step_review.html');
