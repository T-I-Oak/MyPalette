const {diceListReviewFixture} = require('./diceListReviewFixture.cjs');
exports.diceAcquisitionReviewFixture = () => diceListReviewFixture().replace('</script>', `
    const tools=document.querySelector('.ReviewTools');
    for(const id of ['many','mixed','empty','section-frame'])document.querySelector('#'+id).remove();
    const mode=document.createElement('select');mode.id='acquisition-mode';
    for(const [value,label] of [['permanent','永続1個'],['temporary','一時1個'],['multiple','永続2個'],['temporaryMultiple','一時2個'],['chain','永続1個＋一時1個'],['mixed','一時1個＋永続1個'],['reward','達成時に一時1個'],['allTypes','通常2個＋色指定1個＋画材指定2個（計5個）'],['specifiedOnly','色指定1個＋画材指定2個（計3個）']]){
        const option=document.createElement('option');option.value=value;option.textContent=label;mode.append(option);
    }
    const prepare=document.createElement('button');prepare.id='prepare-acquisition';prepare.textContent='ケースを準備';
    const instructions=document.createElement('p');instructions.textContent='初日のロール後にケースを準備→手札の着手。達成時ケースは着手後、筆ダイスを選択して達成。';
    tools.append(mode,prepare,instructions);
    prepare.onclick=()=>{
        const game=review.session.game;
        const effects=mode.value==='allTypes'?[
            {type:'gainNormalDice',count:1,lifetime:'temporary'},
            {type:'gainColorDice',count:1,colors:'orange_blue',lifetime:'permanent'},
            {type:'gainNormalDice',count:1,lifetime:'permanent'},
            {type:'gainMaterialDice',count:2,material:'brush',lifetime:'temporary'}
        ]:mode.value==='specifiedOnly'?[
            {type:'gainColorDice',count:1,colors:'orange_blue',lifetime:'permanent'},
            {type:'gainMaterialDice',count:2,material:'brush',lifetime:'temporary'}
        ]:['chain','mixed'].includes(mode.value)?[{type:'gainNormalDice',count:1,lifetime:mode.value==='mixed'?'temporary':'permanent'},{type:'gainNormalDice',count:1,lifetime:mode.value==='mixed'?'permanent':'temporary'}]:
            [{type:'gainNormalDice',count:['multiple','temporaryMultiple'].includes(mode.value)?2:1,lifetime:['temporary','temporaryMultiple','reward'].includes(mode.value)?'temporary':'permanent'}];
        for(const definition of Object.values(game.definitions))for(const step of definition.steps){
            step.playEffects=mode.value==='reward'?[]:structuredClone(effects);
            step.achievementEffects=mode.value==='reward'?structuredClone(effects):[];
        }
        const die=game.state.dice[0];die.faces[0]={color:'red',material:'brush'};die.current=0;die.used=false;
        reviewRefresh.click();instructions.textContent='準備済み：'+mode.selectedOptions[0].textContent+'。手札で着手して確認してください。';
    };
    </script>`);
