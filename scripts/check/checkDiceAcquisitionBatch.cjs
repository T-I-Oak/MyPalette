const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:3001/MyPalette/';
(async()=>{
 const browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',headless:true});
 try{
  for(const reducedMotion of ['reduce','no-preference']){
   const page=await browser.newPage({viewport:{width:1200,height:900},reducedMotion,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(new URL('tmp_dice_acquisition_review.html',base).href);
   await page.waitForFunction(()=>window.review?.session.game.state.phase==='play'&&!review.session.game.state.rollRequest&&!document.querySelector('[data-game-end-day]').disabled,null,{timeout:90000});
   await page.evaluate(()=>{
    window.acquisitionRollBatches=[];const game=review.session.game,original=game.rollDice;
    game.rollDice=function*(dice,...args){acquisitionRollBatches.push(dice.map(d=>d.id));yield* original.call(this,dice,...args);};
   });
   const before=await page.evaluate(()=>review.session.game.state.dice.length);
   await page.locator('#acquisition-mode').selectOption('allTypes');await page.locator('#prepare-acquisition').click();
   await page.locator('.HandFixedActions button:enabled').first().click();
   await page.locator('.DiceListCandidates').waitFor();
   assert.equal(await page.locator('.DiceListCandidates h2').textContent(),'獲得する一時ダイスの選択 (1/2)');
   assert.equal(await page.locator('.DiceListSection .DiceListRow').count(),before+3);
   assert.equal(await page.locator('.DiceListUnresolved').count(),3);
   const auto=await page.evaluate(n=>review.session.game.state.dice.slice(n),before);
   assert.deepEqual(auto.map(d=>d.lifetime),['permanent','temporary','temporary']);
   assert.deepEqual([...new Set(auto[0].faces.map(f=>f.color))],['orange','blue']);
   assert(auto.slice(1).every(d=>d.faces.every(f=>f.material==='brush')));
   assert(auto.every(d=>d.current===null&&!d.used));assert.deepEqual(await page.evaluate(()=>acquisitionRollBatches),[]);
   const first=await page.evaluate(()=>structuredClone(review.session.game.state.pending.options[1].faces));
   await page.locator('.DiceListAcquire').nth(1).click();
   assert.equal(await page.locator('.DiceListCandidates h2').textContent(),'獲得する永続ダイスの選択 (2/2)');
   assert.equal(await page.locator('.DiceListSection .DiceListRow').count(),before+4);
   assert.equal(await page.locator('.DiceListUnresolved').count(),4);
   assert.equal(await page.evaluate(()=>review.session.game.state.rollRequest),null);
   assert.deepEqual(await page.evaluate(()=>acquisitionRollBatches),[]);
   const selected=await page.evaluate(()=>review.session.game.state.dice.at(-1));
   assert.deepEqual(selected.faces,first);assert.equal(selected.lifetime,'temporary');
   await page.evaluate(()=>reviewPresentation.searchFaces({material:'brush'}));
   assert.equal(await page.locator('.DiceListSection .state-match').count(),await page.evaluate(()=>review.session.game.state.dice.reduce((n,d)=>n+d.faces.filter(f=>f.material==='brush').length,0)));
   await page.screenshot({path:`tmp_dice_acquisition_batch_${reducedMotion}.png`});
   await page.locator('.DiceListClose').click();await page.locator('.DiceListOpen').click();
   assert.equal(await page.locator('.DiceListSection .DiceListRow').count(),before+4);
   const second=await page.evaluate(()=>structuredClone(review.session.game.state.pending.options[2].faces));
   await page.locator('.DiceListAcquire').nth(2).tap();
   await page.waitForFunction(()=>!review.session.game.task&&!document.querySelector('[data-game-end-day]').disabled,null,{timeout:90000});
   assert.deepEqual(await page.evaluate(()=>acquisitionRollBatches.map(ids=>ids.length)),[5]);
   assert.equal(await page.locator('.DiceListSection .DiceListRow').count(),before+5);
   assert.equal(await page.locator('.DiceListUnresolved').count(),0);
   const gained=await page.evaluate(n=>review.session.game.state.dice.slice(n),before);
   assert.deepEqual(gained[3].faces,first);assert.deepEqual(gained[4].faces,second);
   assert(gained.every(d=>Number.isInteger(d.current)&&!d.used));
   // With no choices, both specified types still share one acquisition roll.
   await page.evaluate(()=>{acquisitionRollBatches.length=0;});
   await page.locator('#acquisition-mode').selectOption('specifiedOnly');await page.locator('#prepare-acquisition').click();
   await page.locator('.HandFixedActions button:enabled').first().click();
   await page.waitForFunction(()=>!review.session.game.task&&!document.querySelector('[data-game-end-day]').disabled,null,{timeout:90000});
   assert.deepEqual(await page.evaluate(()=>acquisitionRollBatches.map(ids=>ids.length)),[3]);
   assert.equal(await page.locator('.DiceListSection .DiceListRow').count(),before+8);
   assert.equal(await page.locator('.DiceListCandidates').isVisible(),false);
   assert.deepEqual(errors,[]);console.log('PASS all acquisition types and immediate list',reducedMotion);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
