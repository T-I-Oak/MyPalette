const fs = require('node:fs');
const { diceListReviewFixture } = require('../lib/diceListReviewFixture.cjs');
const html = diceListReviewFixture().replaceAll('"playEffects":[]', '"playEffects":[{"type":"changeSpecialFace","face":"fame1"}]');
fs.writeFileSync('tmp_icon_press_review.html', html);
console.log('tmp_icon_press_review.html');
