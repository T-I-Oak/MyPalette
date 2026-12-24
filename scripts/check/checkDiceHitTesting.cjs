const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const {diceHitTestingFixture}=require('../lib/diceHitTestingFixture.cjs');
const {journalViewports}=require('../lib/viewportCases.cjs');
const base=process.argv[2]||'http://127.0.0.1:3000/MyPalette/';
(async()=>{
 const browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',headless:true});
 const results=[];fs.mkdirSync('tmp_dice_hit_testing',{recursive:true});
 try{
  for(const reducedMotion of ['reduce','no-preference']){
   const page=await browser.newPage({viewport:{width:1200,height:800},hasTouch:true,reducedMotion});
   const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
   await page.route(base,route=>route.fulfill({contentType:'text/html',body:diceHitTestingFixture()}));
   await page.goto(base);await page.waitForFunction(()=>window.scene?.visuals.size===3);
   await page.waitForTimeout(850);
   for(const viewport of journalViewports){
    await page.setViewportSize(viewport);
    if(viewport.width===844)await page.evaluate(()=>{for(let i=0;i<12;i++)scene.group.expandField();});
    for(const scale of [Math.min(1,(viewport.width-20)/536),.65*Math.min(1,(viewport.width-20)/536)]){
     await page.evaluate(scale=>{document.querySelector('#host').style.transform=`scale(${scale})`;},scale);
     await page.waitForTimeout(40);
     // Freeze at the current animation pose to keep pointerdown and the sampled pixel identical.
     await page.evaluate(()=>{window.pausedAnimations=document.getAnimations().filter(a=>a.playState==='running');pausedAnimations.forEach(a=>a.pause());});
     const cases=await page.evaluate(()=>{
      const s=window.scene,rect=s.renderer.domElement.getBoundingClientRect(),entries=[...s.visuals];
      const ordered=[...entries].sort(([,a],[,b])=>Number(b.result.style.zIndex)-Number(a.result.style.zIndex));
      const oracles=new Map(entries.map(([id,v])=>[id,createResultOracle(v)]));
      const found={};
      for(let y=Math.ceil(rect.top)+2;y<rect.bottom-2;y+=3)for(let x=Math.ceil(rect.left)+2;x<rect.right-2;x+=3){
       const painted=ordered.filter(([id])=>oracles.get(id)(x,y));
       let boundary=false;
       for(const [id,v] of entries){
        const oracle=oracles.get(id),expected=oracle(x,y),actual=window.hit(v,s.graphics,x,y);
        // CSS percentages round to layout subpixels; reject boundary samples as click fixtures.
        const near=[[-.25,0],[.25,0],[0,-.25],[0,.25]].some(([dx,dy])=>oracle(x+dx,y+dy)!==expected);
        if(!near && expected!==actual)throw new Error(`painted pixel mismatch ${id} at ${x},${y}`);
        if(near || [[-1,0],[1,0],[0,-1],[0,1]].some(([dx,dy])=>oracle(x+dx,y+dy)!==expected))boundary=true;
       }
       if(boundary)continue;
       const rects=ordered.filter(([,v])=>{const r=v.result.getBoundingClientRect();return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;});
       const ray=new window.THREE.Raycaster();ray.setFromCamera(new window.THREE.Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),s.camera);
       for(const [,v] of entries)v.mesh.updateWorldMatrix(true,false);
       const body=ray.intersectObjects(entries.map(([,v])=>v.mesh),false)[0];
       const bodyId=body?entries.find(([,v])=>v.mesh===body.object)[0]:null;
       const expected=painted[0]?.[0]??bodyId;
       const key=painted.length>1?'overlap':painted.length&&rects[0]?.[0]!==painted[0][0]?'through-icon':!painted.length&&rects.length&&bodyId?'through-body':!painted.length&&rects.length?'empty':painted[0]?.[0]==='C'?'special':painted.length?'normal':bodyId?'body':null;
       if(key&&!found[key])found[key]={x,y,expected};
      }
      return found;
     });
     console.log(reducedMotion,viewport,scale,Object.keys(cases));
     for(const required of ['normal','special','empty','overlap']){
      if(!cases[required])await page.screenshot({path:'tmp_dice_hit_testing/failure.png'});
      assert(cases[required],`missing ${required} ${reducedMotion} ${JSON.stringify(viewport)} ${scale}`);
     }
     for(const [name,c] of Object.entries(cases)){
      for(const input of ['mouse','touch']){
       await page.evaluate(()=>{window.taps=[];});
       if(input==='mouse')await page.mouse.click(c.x,c.y);else await page.touchscreen.tap(c.x,c.y);
       const actual=await page.evaluate(()=>window.taps);
       if(JSON.stringify(actual)!==JSON.stringify(c.expected?[c.expected]:[])){
        console.log(await page.evaluate(c=>({c,target:document.elementFromPoint(c.x,c.y)?.outerHTML,
         hits:[...scene.visuals].map(([id,v])=>({id,hit:hit(v,scene.graphics,c.x,c.y),hidden:v.result.hidden,
          rect:v.result.getBoundingClientRect().toJSON()}))}),c));
        await page.screenshot({path:'tmp_dice_hit_testing/failure.png'});
       }
       assert.deepEqual(actual,c.expected?[c.expected]:[],`${name} ${input} ${JSON.stringify(viewport)} ${scale}`);
      }
     }
     // Reverse DOM order while keeping the explicit depth z-index. The visible target must stay the same.
     await page.evaluate(()=>{const s=window.scene;for(const v of [...s.visuals.values()].reverse())s.overlay.moveBefore(v.label,null);});
     const c=cases.overlap;await page.evaluate(()=>{window.taps=[];});await page.mouse.click(c.x,c.y);
     assert.deepEqual(await page.evaluate(()=>window.taps),[c.expected]);
     results.push({viewport,scale,reducedMotion,cases:Object.keys(cases)});
     await page.evaluate(()=>pausedAnimations.forEach(a=>a.play()));
    }
   }
   await page.screenshot({path:`tmp_dice_hit_testing/${reducedMotion}.png`});
   assert.deepEqual(errors,[]);await page.close();
  }
  fs.writeFileSync('tmp_dice_hit_testing/results.json',JSON.stringify({browser:browser.version(),results},null,2));
  console.log(`PASS: ${results.length} viewport/scale/motion cases, mouse/touch, painted icons, stars, overlap, empty margin, DOM reversal`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
