const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:3001/MyPalette/';
(async()=>{
 const browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',headless:true});
 try{
  for(const reducedMotion of process.env.MYPALETTE_ACQUISITION_MOTION?[process.env.MYPALETTE_ACQUISITION_MOTION]:['reduce','no-preference']){
   const page=await browser.newPage({viewport:{width:1200,height:900},hasTouch:true,reducedMotion});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(new URL('tmp_dice_acquisition_review.html',base).href);
   await page.waitForFunction(()=>window.review?.session.game.state.phase==='play'&&!review.session.game.state.rollRequest&&!document.querySelector('[data-game-end-day]').disabled,null,{timeout:90000});
   await page.locator('#acquisition-mode').selectOption('multiple');await page.locator('#prepare-acquisition').click();
   await page.locator('.HandFixedActions button:enabled').first().click();
   await page.locator('.DiceListCandidates').waitFor();
   assert.equal(await page.locator('.GameChoice').count(),0);
   assert.equal(await page.locator('.DiceListCandidates h2').textContent(),'獲得する永続ダイスの選択 (1/2)');
   assert.equal(await page.locator('.DiceListCandidates p').count(),0);
   assert.equal(await page.locator('.DiceListCandidates .DiceListRow').count(),3);
   assert.equal(await page.locator('.DiceListCandidates .DiceListFace').count(),18);
   assert.equal(await page.locator('.DiceListCandidates canvas').count(),18);
   assert(await page.locator('[data-game-end-day]').isDisabled());
   await page.screenshot({path:`tmp_dice_acquisition_candidates_${reducedMotion}.png`});
   const snapshot=await page.evaluate(()=>JSON.stringify(review.session.game.state));
   await page.locator('.DiceListCandidates .DiceListFace').first().click();
   await page.locator('.PaintingIconDetails').waitFor();
   assert.equal(await page.evaluate(()=>JSON.stringify(review.session.game.state)),snapshot);
   await page.locator('.DiceListClose').click();assert(await page.locator('.DiceList').isHidden());
   await page.evaluate(()=>reviewRefresh());assert(await page.locator('.DiceList').isHidden());
   await page.locator('.DiceListOpen').click();
   assert.equal(await page.evaluate(()=>JSON.stringify(review.session.game.state)),snapshot);
   // Move the list clear of the hand so card inspection remains reachable.
   let h=await page.locator('.DiceListHeading').boundingBox();
   await page.mouse.move(h.x+40,h.y+15);await page.mouse.down();await page.mouse.move(70,180);await page.mouse.up();
   const card=page.locator('[data-scene-area="hand"] .PaintingCard').first();
   await card.click();await page.locator('.GameCardDetail').waitFor();
   await page.locator('.GameCardDetail [data-goal-condition]').first().click();
   assert(await page.locator('.DiceListFace.state-match').count()>0);
   const condition=JSON.parse(await page.locator('.GameCardDetail [data-goal-condition]').first().getAttribute('data-goal-condition'));
   const expected=await page.evaluate(c=>{const matches=d=>d.faces.filter(f=>(!c.color||f.color===c.color)&&(!c.material||f.material===c.material)&&!f.special).length;return {owned:review.session.game.state.dice.reduce((n,d)=>n+matches(d),0),candidates:review.session.game.state.pending.options.reduce((n,d)=>n+matches(d),0)};},condition);
   assert.equal(await page.locator('.DiceListSection .state-match').count(),expected.owned);
   assert.equal(await page.locator('.DiceListCandidates .state-match').count(),expected.candidates);
   await page.locator('.GameCardDetail').getByRole('button',{name:'閉じる',exact:true}).click();
   assert.equal(await page.evaluate(()=>JSON.stringify(review.session.game.state)),snapshot);
   await page.waitForTimeout(3100);assert.equal(await page.locator('.DiceListFace.state-match').count(),0);
   for(const size of [{width:390,height:844},{width:844,height:390},{width:800,height:1200},{width:1200,height:800}]){
    await page.setViewportSize(size);
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
     const rect=await page.locator('.DiceList').boundingBox();assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=size.width+1&&rect.y+rect.height<=size.height+1);
     const overflow=await page.locator('.DiceListScroll').evaluate(n=>n.scrollWidth-n.clientWidth);assert(overflow<=1);
   }
   await page.locator('.DiceListCandidates .DiceListFace').first().tap();
   const resize=await page.locator('.DiceListResize.se').boundingBox(), original=await page.locator('.DiceList').boundingBox();
   await page.mouse.move(resize.x+resize.width/2,resize.y+resize.height/2);await page.mouse.down();await page.mouse.move(resize.x+resize.width/2+70,resize.y+resize.height/2+40);await page.mouse.up();
   assert((await page.locator('.DiceList').boundingBox()).width>original.width);
   const before=await page.evaluate(()=>review.session.game.state.dice.length);
   const first=await page.evaluate(()=>structuredClone(review.session.game.state.pending.options[1].faces));
   await page.locator('.DiceListAcquire').nth(1).click();
   assert(await page.locator('.DiceList').isVisible());
   assert.equal(await page.locator('.DiceListAcquire').count(),3);
   assert.equal(await page.locator('.DiceListCandidates h2').textContent(),'獲得する永続ダイスの選択 (2/2)');
   assert.equal(await page.locator('.DiceListSection .DiceListRow').count(),before+1);
   assert.equal(await page.locator('.DiceListUnresolved').count(),1);
   await page.locator('.DiceListAcquire').nth(2).tap();
   await page.waitForFunction(()=>!review.session.game.state.rollRequest&&!review.session.game.state.pending&&!document.querySelector('[data-game-end-day]').disabled,null,{timeout:90000});
   assert(await page.locator('.DiceList').isVisible()); // Manual reopen owns visibility.
   const dice=await page.evaluate(()=>review.session.game.state.dice);
   assert.equal(dice.length,before+2);assert.deepEqual(dice[before].faces,first);
   assert.equal(dice[before].lifetime,'permanent');assert(Number.isInteger(dice[before].current));
   await page.screenshot({path:`tmp_dice_acquisition_${reducedMotion}.png`});
   // Adjacent mixed-lifetime effects share selection progress and a single roll.
   await page.locator('.DiceListClose').click();
   await page.evaluate(()=>{
    window.acquisitionRollBatches=[];const game=review.session.game, original=game.rollDice;
    game.rollDice=function*(dice,...args){acquisitionRollBatches.push(dice.map(d=>d.id));yield* original.call(this,dice,...args);};
   });
   await page.locator('#acquisition-mode').selectOption('chain');await page.locator('#prepare-acquisition').click();
   await page.locator('.HandFixedActions button:enabled').first().click();await page.locator('.DiceListCandidates').waitFor();
   assert.equal(await page.locator('.DiceListCandidates h2').textContent(),'獲得する永続ダイスの選択 (1/2)');
   await page.locator('.DiceListAcquire').first().click();
   assert(await page.locator('.DiceList').isVisible());
   assert.equal(await page.locator('.DiceListCandidates h2').textContent(),'獲得する一時ダイスの選択 (2/2)');
   assert.equal(await page.evaluate(()=>review.session.game.state.rollRequest),null);
   assert.deepEqual(await page.evaluate(()=>acquisitionRollBatches),[]);
   await page.screenshot({path:`tmp_dice_acquisition_mixed_${reducedMotion}.png`});
   await page.locator('.DiceListAcquire').first().click();assert(await page.locator('.DiceList').isHidden());
   await page.waitForFunction(()=>!review.session.game.task,null,{timeout:90000});
   assert.deepEqual(await page.evaluate(()=>acquisitionRollBatches.map(ids=>ids.length)),[2]);
   assert.deepEqual(errors,[]);console.log('PASS acquisition',reducedMotion);
   await page.close();
  }
  for(const mode of ['permanent','temporary','multiple','temporaryMultiple','mixed','reward']) {
   const page=await browser.newPage({viewport:{width:1200,height:900},reducedMotion:'reduce',hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(new URL('tmp_dice_acquisition_review.html',base).href);
   await page.waitForFunction(()=>window.review?.session.game.state.phase==='play'&&!review.session.game.state.rollRequest&&!document.querySelector('[data-game-end-day]').disabled,null,{timeout:90000});
   await page.locator('#acquisition-mode').selectOption(mode);await page.locator('#prepare-acquisition').click();
   const preopened=mode==='permanent';if(preopened)await page.locator('.DiceListOpen').click();
   await page.locator('.HandFixedActions button:enabled').first().click();
   if(mode==='reward'){
    await page.waitForFunction(()=>!document.querySelector('[data-game-end-day]').disabled);
    await page.locator('.DiceResult[data-die-id="D1"]').click();
    await page.getByRole('button',{name:'選択ダイスで達成',exact:true}).click();
   }
   await page.locator('.DiceListCandidates').waitFor();
   const count=['multiple','temporaryMultiple','mixed'].includes(mode)?2:1, before=await page.evaluate(()=>review.session.game.state.dice.length);
   for(let i=0;i<count;i++){
    if(i)assert(await page.locator('.DiceList').isVisible());
    await page.locator('.DiceListAcquire').first().click();
   }
   assert.equal(await page.locator('.DiceList').isVisible(),preopened);
   await page.waitForFunction(()=>!review.session.game.task,null,{timeout:90000});
   const dice=await page.evaluate(()=>review.session.game.state.dice);assert.equal(dice.length,before+count);
   const expected=mode==='mixed'?['temporary','permanent']:Array(count).fill(['temporary','temporaryMultiple','reward'].includes(mode)?'temporary':'permanent');
   assert.deepEqual(dice.slice(before).map(d=>d.lifetime),expected);assert(dice.slice(before).every(d=>Number.isInteger(d.current)));
   await page.evaluate(()=>review.dispose());assert(await page.locator('.DiceList').isHidden());
   assert.equal(await page.locator('.DiceListAcquire').count(),0);assert.deepEqual(errors,[]);
   console.log('PASS acquisition mode',mode);await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
