const fs = require('node:fs');
const {diceAcquisitionReviewFixture} = require('../lib/diceAcquisitionReviewFixture.cjs');
fs.writeFileSync('tmp_dice_acquisition_review.html',diceAcquisitionReviewFixture());
console.log('Created tmp_dice_acquisition_review.html (saved settings unchanged)');
