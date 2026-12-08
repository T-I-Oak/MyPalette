const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE||'playwright');
const {installBuiltAssetRoutes}=require('../lib/builtAssetRoutes.cjs');
const {version}=require('../../package.json');
const base=process.argv[2]||'http://127.0.0.1:3000/MyPalette/';
const output='tmp_fixed_card_names';
const hash=()=>crypto.createHash('sha256').update(fs.readFileSync('public/data/cards.json')).digest('hex');
(async()=>{const before=hash(),browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL||'msedge'});try{
 fs.mkdirSync(output,{recursive:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const language=await context.newPage();await language.goto(base);await language.locator('.SettingsButton').click();await language.locator('[data-language="en"]').click();await language.locator('.SettingsClose').click();
 const editor=await context.newPage(),errors=[];editor.on('pageerror',e=>errors.push(e.message));await editor.goto(new URL('dev.html#settings',base).href);
 await editor.locator('.OverviewCardLink').first().waitFor();assert.equal(await editor.locator('#app-version').textContent(),version);
 const names=await editor.evaluate(async url=>{const {cardNameResources,japaneseCardName}=await import(url);return Object.keys(cardNameResources).map(id=>({id,ja:japaneseCardName(id),en:cardNameResources[id]['lang-store'].en}));},new URL('src/cardNames.js',base).href);
 assert.deepEqual(await editor.locator('.Overview .card-name').allTextContents(),names.map(n=>n.ja));
 await editor.locator('.OverviewCardLink').first().click();
 for(const name of names){await editor.getByRole('button',{name:`${name.id}　${name.ja}`,exact:true}).click();assert.equal(await editor.locator('.CardHeading .CardName').textContent(),name.ja);assert.equal(await editor.locator('.CardHeading input').count(),0);}
 await editor.getByRole('button',{name:`${names[0].id}　${names[0].ja}`,exact:true}).click();
 let saved;
 await editor.route('**/api/card-settings',async route=>{if(route.request().method()!=='PUT')return route.continue();saved=route.request().postDataJSON();await route.fulfill({contentType:'application/json',body:JSON.stringify({revision:'browser-fixed-names'})});});
 const check=editor.locator('.MetadataRow input').first();await check.setChecked(!(await check.isChecked()));
 await editor.getByRole('button',{name:'ゲーム設定を保存',exact:true}).click();await editor.waitForFunction(()=>document.querySelector('.Message').textContent.includes('保存しました'));
 assert.equal(saved.cards.length,45);for(const card of saved.cards)assert.equal(Object.hasOwn(card,'name'),false);
 await editor.screenshot({path:`${output}/editor-readonly.png`});
 for(const mode of ['development','built']){
  const game=await context.newPage();game.on('pageerror',e=>errors.push(e.message));
  if(mode==='built'){process.env.MYPALETTE_VERIFY_DIST='1';await installBuiltAssetRoutes(game,base);delete process.env.MYPALETTE_VERIFY_DIST;}
  await game.goto(base);assert.match(await game.locator('.TitleMetadata').textContent(),new RegExp(`v${version.replaceAll('.','\\.')}$`));await game.locator('.TitleMenuButton').click();
  await game.waitForFunction(()=>document.querySelector('.HandFixedActions button:enabled')&&document.querySelectorAll('.CardSceneCard').length===45,null,{timeout:90000});
  for(const name of names){const card=game.locator(`[data-scene-id="${name.id}"] .PaintingCard`);assert.equal(await card.locator('.PaintingTitle').textContent(),name.en);for(const alt of await card.locator('.PaintingImage').evaluateAll(images=>images.map(n=>n.alt).filter(Boolean)))assert.equal(alt,name.en);}
  const source=game.locator('[data-scene-area="hand"] .PaintingCard').first(),id=await source.getAttribute('data-card-id'),name=names.find(n=>n.id===id);await source.locator('.PaintingName').click();
  const detail=game.locator('.GameCardDetail');assert.equal(await detail.getAttribute('aria-label'),name.en);await detail.getByRole('tab',{name:'Step 2',exact:true}).click();
  await language.locator('.SettingsButton').click();await language.locator('[data-language="ja"]').click();await language.locator('.SettingsClose').click();await game.waitForFunction(()=>document.documentElement.lang==='ja');
  assert.equal(await detail.locator('.PaintingTitle').textContent(),name.ja);assert.equal(await detail.getAttribute('aria-label'),name.ja);assert.equal(await detail.locator('[aria-selected="true"]').textContent(),'Step 2');
  await detail.getByRole('button',{name:'閉じる',exact:true}).click();await game.screenshot({path:`${output}/${mode}-ja.png`});
  for(const name of names)assert.equal(await game.locator(`[data-scene-id="${name.id}"] .PaintingTitle`).textContent(),name.ja);
  await game.close();await language.locator('.SettingsButton').click();await language.locator('[data-language="en"]').click();await language.locator('.SettingsClose').click();
  console.log(`PASS ${mode}: 45 fixed names, localized card/detail/alt, selected detail tab preserved`);
 }
 assert.deepEqual(errors,[]);assert.equal(hash(),before);fs.writeFileSync(`${output}/report.json`,JSON.stringify({version,editorNames:45,gameNames:45,modes:['development','built'],saveHasNoName:true,sourceUnchanged:true,browser:browser.version()},null,2));console.log('PASS editor: Japanese fixed names, no input, name-free save, actual settings file unchanged');await context.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
