const assert = require('node:assert/strict');
const {chromium} = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
// 正式入口の作品数変化・固定操作位置・重なり時の入力を検証する。
// 検証用の目標と効果はブラウザー内だけで変更し、保存済み設定は変更しない。
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try { for (const reducedMotion of ['reduce','no-preference']) {
  const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/src/main.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('    mountGame(root, settings, presentation, () => {','    window.layoutPresentation = presentation; window.layoutGame = mountGame(root, settings, presentation, () => {')+'\nwindow.layoutTestScreen = layoutScreen;'});});
  await page.goto(base);
  await page.getByRole('button',{name:'ゲーム開始',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.HandFixedActions button:enabled')&&!layoutPresentation.cards.busy,null,{timeout:90000});
  const setup=await page.evaluate(()=>{const g=layoutGame.session.game;const die=g.state.dice.find(d=>!d.used&&!d.faces[d.current].special);if(!die)throw Error('No normal die');const ids=g.state.hand.slice(0,2).map(c=>c.id);for(const id of ids){const c=g.state.hand.find(c=>c.id===id);g.step(c).playEffects=[];g.step(c).achievementEffects=[];g.step(c).goals=[{color:die.faces[die.current].color,material:null}];}return {ids,die:die.id};});
  const idle=()=>page.waitForFunction(()=>!layoutPresentation.cards.busy&&!layoutGame.session.game.task&&!document.querySelector('[data-card-scene-motion]'),null,{timeout:90000});
  for(const id of setup.ids){await page.locator(`.HandFixedActions [data-card-id="${id}"] button:enabled`).click();await idle();}
  assert.equal(await page.evaluate(()=>layoutGame.session.game.state.field.length),2);
  for(const viewport of [{width:1200,height:800},{width:390,height:844},{width:844,height:390}]){
   await page.setViewportSize(viewport);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const positions=await page.evaluate(()=>{const area=layoutTestScreen.areas.get('play');return [...document.querySelectorAll('.PlayFixedActions > .GameCardActions')].map(n=>{const r=n.getBoundingClientRect();const painting=document.querySelector(`.PlayPainting[data-painting-id="${n.dataset.cardId}"]`).getBoundingClientRect();return {paintingCenter:painting.x+painting.width/2,center:r.x+r.width/2,top:r.y,bottom:r.bottom,area:area.layoutFrame.rect,scale:area.layoutFrame.fixedScale};});});
   assert.equal(positions.length,2);
   await page.screenshot({path:`tmp_play_offset_${viewport.width}x${viewport.height}_${reducedMotion}.png`});
   for(const p of positions){assert(Math.abs(p.center-p.paintingCenter)<.1);assert(p.center>=p.area.x&&p.center<=p.area.x+p.area.width);assert(Math.abs(p.top-(p.area.y+p.area.height-40*p.scale))<.1);assert(p.bottom<=p.area.y+p.area.height+.1);}
  }
  const die=await page.locator(`.PaletteViewport .DiceResult[data-die-id="${setup.die}"]`).boundingBox();await page.mouse.click(die.x+die.width/2,die.y+die.height/2);
  await page.locator('.PlayFixedActions').getByRole('button',{name:'選択ダイスで達成',exact:true}).first().click();await idle();
  assert.equal(await page.evaluate(()=>layoutGame.session.game.state.field.length),1);
  const day=await page.evaluate(()=>layoutGame.session.game.state.day);
  await page.getByRole('button',{name:'今日の仕事を終える',exact:true}).click();
  await page.waitForFunction(day=>layoutGame.session.game.state.day>day&&!layoutPresentation.cards.busy&&!layoutGame.session.game.task,day,{timeout:90000});
  assert.deepEqual(errors,[]);
  await page.screenshot({path:`tmp_play_offset_${reducedMotion}.png`});
  console.log(JSON.stringify({reducedMotion,fieldCounts:[0,1,2,1],layouts:'A/B/resized',achievement:'passed',endDay:'passed'}));await page.close();
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
