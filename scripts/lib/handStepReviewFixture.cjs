const { diceListReviewFixture } = require('./diceListReviewFixture.cjs');

exports.handStepReviewFixture = () => diceListReviewFixture()
    .replace('<button id="scale">固定倍率切替</button>', '')
    .replace('let narrow=false,large=false;', 'let narrow=false;')
    .replace(/    document.querySelector\('#scale'\).onclick=.*\n/, '')
    .replace('<button id="section-frame"', `<select id="step"><option value="0">Step 0</option><option value="1">Step 1</option><option value="2" selected>Step 2</option></select>
    <select id="timing"><option value="play">プレイ時</option><option value="reward">達成時</option></select>
    <select id="case"><option value="normal">単発</option><option value="same">同じ変更先を連続</option>
    <option value="chain">異なる変更先を連続</option><option value="one">対象1枚</option><option value="empty">対象なし</option>
    <option value="many">手札を増やす</option><option value="roll">前後にロール待機</option></select>
    <button id="prepare">ケースを準備</button><output id="instruction"></output><button id="section-frame"`)
    .replace("    document.querySelector('#many').onclick", `
    document.querySelector('#prepare').onclick=()=>{
        const game=review.session.game,s=game.state;
        if(game.task||reviewPresentation.cards.busy)return;
        const mode=document.querySelector('#case').value,step=Number(document.querySelector('#step').value);
        change(s=>{
            s.dice.forEach(die=>{die.used=false;die.faces=die.faces.map(()=>({color:'orange',material:'brush'}));});
            if(mode==='many')s.hand.push(...s.deck.splice(0,Math.min(5,s.deck.length)));
            if(mode==='one'||mode==='empty')s.deck.push(...s.hand.splice(mode==='one'?2:1));
        });
        reviewScene.group.dice.forEach((die,i)=>die.setPosition({x:(i-1)*7,y:1,z:0}));
        const effect={type:'changeCardStep',step};
        const sequence=mode==='same'?[effect,effect]:mode==='chain'?[effect,{type:'changeCardStep',step:(step+1)%3}]:[effect];
        sequence.push({type:'gainRerolls',count:2});
        if(mode==='roll'){sequence.unshift({type:'gainColorDice',colors:'red_green',count:1,lifetime:'temporary'});sequence.push({type:'gainColorDice',colors:'red_green',count:1,lifetime:'temporary'});}
        const card=s.hand[0];
        for(const target of s.hand.filter(item=>item.id!==card.id)){
            game.definitions[target.id].steps.forEach((value,index)=>{
                value.goals=[index===0?{material:'brush',color:null}:index===1?{material:null,color:'blue'}:{material:'airbrush',color:null}];
                value.playEffects=[{type:'changeFame',amount:index+1}];
                value.achievementEffects=[{type:'drawCards',count:index+1}];
            });
        }
        game.step(card).playEffects=document.querySelector('#timing').value==='play'?sequence:[];
        game.step(card).achievementEffects=document.querySelector('#timing').value==='reward'?sequence:[];
        window.stepReviewTarget=card.id;
        if(mode==='empty'){
            change(s=>{s.deck.push(...s.hand.splice(0));game.run(game.effects(sequence));});
        }
        document.querySelector('#instruction').textContent='先頭手札を着手。達成時はD1を選んで達成。手札の適用ボタン、またはカード面→詳細で適用。';
    };
    document.querySelector('#many').onclick`)
    .replace('<button id="section-frame" aria-pressed="true">セクション枠切替</button>', '')
    .replace(/    document.querySelector\('#section-frame'\).onclick=event=>\{[\s\S]*?\n    \};\n/, '');
