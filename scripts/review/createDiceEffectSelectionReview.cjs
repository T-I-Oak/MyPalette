const fs = require('node:fs');
const { diceEffectSelectionFixture } = require('../lib/diceEffectSelectionFixture.cjs');
fs.writeFileSync('tmp_dice_effect_selection_review.html', diceEffectSelectionFixture());
console.log('tmp_dice_effect_selection_review.html');
