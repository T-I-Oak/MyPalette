const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const {version}=require('../../package.json');
const {installBuiltAssetRoutes}=require('../lib/builtAssetRoutes.cjs');
const base=process.argv[2]||'http://127.0.0.1:3000/MyPalette/';
const verifyDist=process.env.MYPALETTE_VERIFY_DIST==='1';
const startTitle=page=>page.getByRole('button',{name:'ゲーム開始',exact:true});
const startDay=page=>page.getByRole('button',{name:'今日の仕事を始める',exact:true});
const endDay=page=>page.getByRole('button',{name:'今日の仕事を終える',exact:true});
async function switchLanguage(page, code) {
 const toggle=page.locator('#panel-toggle'), settings=page.locator('.SettingsButton');
 const panelClosed=await settings.isHidden();
 if(panelClosed) await toggle.click();
 await settings.click();
 await page.locator(`[data-language="${code}"]`).click();
 assert.equal(await page.locator('html').getAttribute('lang'),code);
 await page.locator('.SettingsClose').click();
 if(panelClosed) await toggle.click();
}
async function checkCollectionRetry(page, english) {
 for(const [name, message, selector] of [
  [english?'Gallery':'ギャラリー', english?'The gallery could not open. Please try again.':'ギャラリーを開けませんでした。もう一度お試しください。', '.GalleryScreen'],
  [english?'Records':'記録', english?'Records could not open. Please try again.':'記録を開けませんでした。もう一度お試しください。', '.RecordsScreen'],
 ]){
  await page.route('**/data/cards.json',route=>route.abort(),{times:1});
  const button=page.getByRole('button',{name,exact:true});
  await button.click();
  await page.locator('.TitleNotice').filter({hasText:message}).waitFor();
  assert.ok(await button.isEnabled());
  await button.click();
  await page.locator(selector).waitFor();
  await page.getByRole('button',{name:english?'Return to menu':'メニューに戻る',exact:true}).click();
 }
}
const titleGeometry=page=>page.locator('.TitleMenuButton').evaluate(async button=>{
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 return [button,button.querySelector('.TitleFrame'),button.querySelector('.TitlePlaque')]
  .map(node=>node.getBoundingClientRect().toJSON());
});
const waitForRoll=page=>page.waitForFunction(()=>{
 const button=[...document.querySelectorAll('.PaletteFixedActions button')].find(node=>node.textContent==='すべてリロール');
 return button&&!button.disabled;
},null,{timeout:60000}).catch(async error=>{
 console.error('roll wait state',await page.evaluate(()=>({
  titleVisible:!document.querySelector('.TitleScreen')?.hidden,
  notice:document.querySelector('.TitleNotice')?.textContent,
  resultVisible:!!document.querySelector('.ResultJournal'),
  day:document.querySelector('.InfoDay')?.textContent,
  buttons:[...document.querySelectorAll('.PaletteFixedActions button')].map(n=>({text:n.textContent,disabled:n.disabled})),
  canvasCount:document.querySelectorAll('canvas').length
 })));
 throw error;
});
(async()=>{const browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL||'msedge',headless:true});try{
 const runs=[],finalScreens=[];
 for(let i=0;i<4;i++){
  console.log('startup check run',i);
  const viewport=i===1?{width:390,height:844}:{width:1200,height:900};
  const context=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[],developerRequests=[];
  page.on('request',request=>{if(new URL(request.url()).pathname.endsWith('/dev.html'))developerRequests.push(request.url());});
  await installBuiltAssetRoutes(page,base);
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await page.goto(base);
  await page.getByRole('heading',{name:'My Palette',exact:true}).waitFor();
  assert.equal(await page.locator('.TitleMetadata').textContent(),`© T.I.OAK 2027 | GameWorks OAKv${version}`);
  assert.equal(await page.getByRole('link',{name:'GameWorks OAK',exact:true}).getAttribute('href'),'https://t-i-oak.github.io/GameWorksOAK/');
  assert.equal(await startDay(page).count(),0);
  const before=await titleGeometry(page);
  if(i!==3){
   let release;
   const waiting=new Promise(resolve=>{release=resolve;});
   await page.route('**/data/cards.json',async route=>{
    await waiting;
    if(i===0)await route.fulfill({body:'{}'});
    else if(i===2)await route.fulfill({status:503,body:'Unavailable'});
    else await route.fallback();
   },{times:1});
   try {
    await startTitle(page).click();
    await page.getByText('ゲームの準備をしています…',{exact:true}).waitFor();
    assert.ok(await startTitle(page).isDisabled());
    assert.deepEqual(await titleGeometry(page),before);
   } finally {
    release();
   }
  }else{
   await page.route('**/assets/dice/brush_grayscale.png',route=>route.abort(),{times:1});
   await startTitle(page).click();
  }
  if(i!==1){
   const retry=startTitle(page);
   await page.getByRole('status').filter({hasText:'ゲームを開始できませんでした。'}).waitFor();
   await retry.waitFor();
   assert.match(await page.getByRole('status').textContent(),/ゲームを開始できませんでした。/);
   assert.match(await page.getByRole('status').textContent(),/「ゲーム開始」を押して、もう一度お試しください。/);
   assert.ok(await page.getByRole('heading',{name:'My Palette',exact:true}).isVisible());
   assert.equal(await startDay(page).count(),0);
   assert.doesNotMatch(await page.getByRole('status').textContent(),/cards|配列|ステップ|制作途中/);
   assert.equal(await page.getByRole('button',{name:'再読み込み',exact:true}).count(),0);
   const retryGeometry=await titleGeometry(page);
   assert.deepEqual(retryGeometry,before);
   assert.equal(retryGeometry[1].width / retryGeometry[1].height > 1, true);
   assert.ok(await page.locator('.TitlePlaque').evaluate(node=>node.scrollWidth<=node.clientWidth), 'retry label must fit its plaque');
   assert.ok(retryGeometry.every(rect=>rect.left>=0&&rect.top>=0&&rect.right<=viewport.width&&rect.bottom<=viewport.height), 'retry button must remain within viewport');
   if(i===3){
    await switchLanguage(page,'en');
    await page.getByText('Press “Start game” to try again.',{exact:false}).waitFor();
    assert.ok(await page.getByRole('button',{name:'Start game',exact:true}).isEnabled());
    await switchLanguage(page,'ja');
   }
   await retry.click();
  }
  await page.locator('.InfoDay').waitFor();
  assert.equal(await startDay(page).count(),0);
  assert.equal(await page.locator('.StartIssues').count(),0);
  assert.equal(await page.getByRole('button',{name:'入口へ戻る',exact:true}).count(),0);
  assert.equal(await page.locator('.LayoutScreen').getAttribute('data-layout'),i===1?'B':'A');
  const readyMs=await page.evaluate(()=>performance.now());
  await waitForRoll(page);
  assert.equal(await page.locator('.PaletteViewport .DiceResult:not([hidden])').count(),3);
  const handPanels = page.locator('[data-scene-area="hand"] .PaintingPanel');
  assert.ok(await handPanels.count() > 0);
  assert.ok(await handPanels.evaluateAll(panels => panels.every(panel => {
   const canvas = panel.querySelector('.PaintingIconLayer');
   return panel.querySelectorAll('canvas').length === 1 &&
    canvas?.getAttribute('aria-hidden') === 'true' && canvas.width > 0 &&
    [...panel.querySelectorAll('.PaintingIconFrame')].every(frame => frame.parentElement.getAttribute('aria-label'));
  })), 'each hand card uses one icon canvas with individually labeled hit regions');
  const metrics=await page.evaluate(()=>({settledMs:performance.now()}));
  runs.push({viewport,readyMs:Math.round(readyMs),...metrics});
  if(i<2){
   const playSurface=await page.locator('.PlayPaintingSurface').elementHandle();
   const result=page.locator('.ResultJournal');
   for(let day=1;day<=4;day++){
    await waitForRoll(page);
    assert.match(await page.locator('.InfoDay').textContent(),new RegExp('Day '+day));
    await endDay(page).click();
    const confirmation=page.getByRole('button',{name:'仕事を終える',exact:true});
    if(await confirmation.count())await confirmation.click();
    await page.waitForFunction(previousDay=>document.querySelector('.ResultJournal')?.inert===false ||
      (new RegExp(`Day ${previousDay+1}(?![0-9])`).test(document.querySelector('.InfoDay')?.textContent||'') &&
       document.querySelector('[data-game-end-day]')?.disabled===false),day,{timeout:60000});
    if(await result.isVisible())break;
   }
   assert.ok(await result.isVisible());
   finalScreens.push({viewport,text:await result.innerText()});
   if(process.env.MYPALETTE_ACCEPTANCE_EVIDENCE){
    fs.mkdirSync(process.env.MYPALETTE_ACCEPTANCE_EVIDENCE,{recursive:true});
    await page.screenshot({path:require('node:path').join(process.env.MYPALETTE_ACCEPTANCE_EVIDENCE,`final-result-${i===1?'B':'A'}.png`)});
   }
   assert.equal(await page.locator('.JournalActions button').nth(1).getAttribute('tabindex'),'-1');
   assert.equal(await page.evaluate(()=>document.activeElement.textContent==='終了'),false);
   for(const key of ['Tab','Shift+Tab']){
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(()=>document.activeElement.closest('.ResultJournal')!==null),false);
   }
   await page.locator('.JournalActions button').nth(1).click();
   assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('TitleMenuButton')),false);
   if(i===0) await checkCollectionRetry(page,false);
   await startTitle(page).click();await waitForRoll(page);
   assert.ok(await playSurface.evaluate(surface=>surface===document.querySelector('.PlayPaintingSurface')),
    'タイトルから再開した局も同じイーゼル描画シーンを使う');
   await playSurface.dispose();
   assert.match(await page.locator('.InfoDay').textContent(),/Day 1/);
   assert.equal(await startDay(page).count(),0);
   if(i===0){
    // Reopen with the saved unlock and the English language preference.
    await page.evaluate(()=>localStorage.setItem('gameworks_portal_lang','en'));
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await checkCollectionRetry(page,true);
   }
  }
  assert.deepEqual(errors,i===2?[`503 ${new URL('data/cards.json',base)}`]:[]);
  if(verifyDist)assert.deepEqual(developerRequests,[],'production startup must never request dev.html');
  await context.close();
 }
 const unexpectedContext=await browser.newContext();
 try{
  const page=await unexpectedContext.newPage();
  await installBuiltAssetRoutes(page,base);
  await page.addInitScript(()=>{
   const fetchResource=window.fetch;
   window.fetch=async (url,options)=>{
    if(typeof url==='string'&&url.endsWith('/data/cards.json')) throw new Error('Unexpected settings reader failure');
    return fetchResource(url,options);
   };
  });
  await page.goto(base);
  const error=page.waitForEvent('pageerror');
  await startTitle(page).click();
  assert.equal((await error).message,'Unexpected settings reader failure');
  assert.doesNotMatch(await page.locator('.TitleNotice').textContent(),/もう一度お試しください/);
 }finally{await unexpectedContext.close();}
 fs.writeFileSync('tmp_production_startup_runs.json',JSON.stringify(runs,null,2));
 if(!verifyDist){
 const page=await browser.newPage({viewport:{width:1200,height:900}}),errors=[];
 const devBase=base;
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto(devBase+'dev.html#dice');await page.getByRole('button',{name:'カード設定を開く',exact:true}).waitFor();
 assert.equal(await page.locator('#app-version').textContent(),version);
 assert.equal(await page.locator('.DiceLab').count(),0);assert.equal(await page.getByRole('button',{name:'ダイス動作確認を開く',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'ゲーム開始',exact:true}).count(),0);
 assert.equal(await page.locator('.GameMenu button').count(),2);
 await page.goto('about:blank');await page.goto(devBase+'dev.html#easel');await page.getByRole('button',{name:'カード設定を開く',exact:true}).waitFor();
 assert.equal(await page.locator('.EaselLab').count(),0);assert.equal(await page.getByRole('button',{name:'イーゼル確認を開く',exact:true}).count(),0);
 await page.goto('about:blank');await page.goto(devBase+'dev.html#icons');await page.locator('#editor canvas').first().waitFor();
 assert.deepEqual(errors,[]);
 }
 const report={conditions:{browser:browser.version(),deviceScaleFactor:1,cache:'fresh browser context per run',network:process.env.MYPALETTE_VERIFY_DIST==='1'?'dist assets routed in browser over existing localhost origin, no throttling':`${new URL(base).origin}, no throttling`,reducedMotion:true},runs,finalScreens};
 fs.writeFileSync('tmp_production_startup.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 console.log(`PASS: ${verifyDist?'dist game only (developer scope excluded)':'development game and developer scope'}; stable title while loading, settings and image retry, localized collection retry, unexpected error propagation, day progression and restart in layouts A/B`);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
