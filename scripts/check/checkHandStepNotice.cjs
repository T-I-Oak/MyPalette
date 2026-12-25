const { holdIcon } = require('../lib/holdIcon.cjs');
const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');const fs=require('node:fs');const base=process.argv[2]||'http://127.0.0.1:3000/MyPalette/';fs.mkdirSync('tmp_hand_step',{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',headless:true});
 try{
 for(const touch of [false,true]){
 const page=await browser.newPage({viewport:{width:touch?390:1200,height:900},reducedMotion:'reduce',hasTouch:touch});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'tmp_hand_step_review.html');
 assert.equal(await page.locator('#scale, #section-frame').count(),0);
 await page.waitForFunction(()=>window.reviewScene&&!review.session.game.task&&document.querySelector('.HandFixedActions button:enabled'),null,{timeout:90000});
 await page.click('#prepare');await page.locator('.HandFixedActions button').first().click();
 const icon=page.locator('.HandSelectionNotice .CardIcon');await icon.waitFor();
 const alignment=await page.evaluate(()=>{
   const artworks=[...document.querySelectorAll('[data-scene-area="hand"] .PaintingArtwork')].map(n=>n.getBoundingClientRect());
   const average=artworks.reduce((sum,r)=>sum+r.top+r.height/2,0)/artworks.length;
   const notice=document.querySelector('.HandSelectionNotice').getBoundingClientRect();
   return Math.abs(notice.top+notice.height/2-average);
 });assert(alignment<2);
 const tip=page.locator('.IconTooltip');
 if(!touch){await icon.hover();assert(await tip.isVisible());assert((await tip.textContent()).includes('ステップを2'));await page.mouse.move(0,0);assert.equal(await tip.count(),0);}
 await holdIcon(page,icon,touch,async()=>{
 assert(await tip.isVisible());
 await page.screenshot({path:`tmp_hand_step/notice-description-${touch?'touch':'mouse'}.png`});
 });
 if(touch)assert.equal(await tip.count(),0);else {assert(await tip.isVisible());await page.mouse.move(0,0);assert.equal(await tip.count(),0);}
 await icon.hover();
 const button=page.locator('.HandFixedActions [data-hand-step]:enabled').first();
 const box=await button.boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await page.waitForFunction(()=>!review.session.game.state.pending&&!reviewPresentation.cards.busy);
 assert.equal(await tip.count(),0);assert(await page.locator('.HandSelectionNotice').isHidden());assert.deepEqual(errors,[]);
 await page.close();
 }
 console.log('notice hover / mouse press / touch press / release / apply cleanup passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
