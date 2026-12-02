const { diceListReviewFixture } = require('./diceListReviewFixture.cjs');
exports.diceEffectSelectionFixture = () => diceListReviewFixture()
    .replace('<button id="section-frame"', `<select id="effect">
        <option value="changeColor">EUI-07 色を赤に変更</option><option value="changeMaterial">EUI-08 画材を筆に変更</option>
        <option value="changeSpecialFace">EUI-09 名声+1面に変更</option><option value="useDie">EUI-10 2個使用済み化</option>
        <option value="reroll">EUI-06 即時リロール</option></select>
        <select id="timing"><option value="play">着手時</option><option value="reward">達成時</option></select>
        <select id="case"><option value="normal">通常・特殊／永続・一時</option><option value="chain">連続効果</option>
        <option value="short">指定数不足</option><option value="empty">対象なし</option></select>
        <button id="prepare">ケースを準備</button><output id="instruction"></output><button id="section-frame"`)
    .replace("    document.querySelector('#many').onclick", `
    const effects = {changeColor:{type:'changeColor',color:'red'},changeMaterial:{type:'changeMaterial',material:'brush'},
        changeSpecialFace:{type:'changeSpecialFace',face:'fame1'},useDie:{type:'useDie',count:2},reroll:{type:'reroll'}};
    document.querySelector('#prepare').onclick=()=>{
        const game=review.session.game,s=game.state;
        if(game.task||reviewPresentation.cards.busy)return;
        const mode=document.querySelector('#case').value,type=document.querySelector('#effect').value;
        change(s=>s.dice.forEach((die,i)=>{
            die.used=mode==='empty'||mode==='short'&&i>0;
            die.lifetime=i===1?'temporary':'permanent';
            die.faces=die.faces.map(()=>i===0?{color:'orange',material:'brush'}:{special:i===1?'fame1':'draw1'});
        }));
        reviewScene.group.dice.forEach((die,i)=>die.setPosition({x:(i-1)*7,y:1,z:0}));
        const selected=effects[type],sequence=mode==='chain'?[selected,selected,{type:'gainRerolls',count:2}]:[selected];
        const card=s.hand[0];
        game.step(card).playEffects=document.querySelector('#timing').value==='play'?sequence:[];
        game.step(card).achievementEffects=document.querySelector('#timing').value==='reward'?sequence:[];
        window.effectBefore=structuredClone(s.dice);window.effectTarget=card.id;
        document.querySelector('#instruction').textContent='先頭手札を着手。達成時はD1を選んで達成。その後パレット／リストで対象を選択・解除し、下部で確定。';
    };
    document.querySelector('#many').onclick`);
