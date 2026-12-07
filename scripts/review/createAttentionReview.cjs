const fs = require('node:fs');
const { diceEffectSelectionFixture } = require('../lib/diceEffectSelectionFixture.cjs');
const { handStepReviewFixture } = require('../lib/handStepReviewFixture.cjs');
const fixture = diceEffectSelectionFixture()
    .replace('<select id="effect">', '<select id="effect"><option value="gainStockCards">公開ストック取得</option><option value="exchangeCards">手札交換（返却→取得）</option>')
    .replace('<button id="prepare">', '<button id="end-attention">仕事終了の注目を準備</button><button id="prepare">')
    .replace('const effects = {', `document.querySelector('#end-attention').onclick=()=>change(s=>{
        if(review.session.game.task||reviewPresentation.cards.busy)return;
        s.dice.forEach(die=>{die.used=true;});s.rerolls=0;
    });
    const effects = {gainStockCards:{type:'gainStockCards',count:1},exchangeCards:{type:'exchangeCards',count:1},`);
fs.writeFileSync('tmp_attention_review.html', fixture);
fs.writeFileSync('tmp_hand_step_review.html', handStepReviewFixture());
console.log('tmp_attention_review.html / tmp_hand_step_review.html');
