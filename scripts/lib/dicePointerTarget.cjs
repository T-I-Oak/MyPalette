// Locate a painted pixel rather than assuming the transparent image rectangle is clickable.
async function dicePointerTarget(page, sceneName, excludedId = null, requiredId = null) {
 return page.evaluate(async ({sceneName,excludedId,requiredId})=>{
  const {resultContainsPoint}=await import('/MyPalette/src/dice/resultHitTesting.js');
  const s=window[sceneName], entries=[...s.visuals].sort(([,a],[,b])=>Number(b.result.style.zIndex)-Number(a.result.style.zIndex));
  for(const [id,v] of entries){
   if(id===excludedId || (requiredId && id!==requiredId) || v.result.hidden)continue;
   const r=v.result.getBoundingClientRect();
   for(const u of [.5,.4,.6,.3,.7,.2,.8])for(const w of [.5,.4,.6,.3,.7,.2,.8]){
    const x=r.left+r.width*u,y=r.top+r.height*w;
    if(!resultContainsPoint(v,s.graphics,x,y))continue;
    const front=entries.find(([,other])=>!other.result.hidden && resultContainsPoint(other,s.graphics,x,y));
    if(front?.[0]===id)return{id,x,y};
   }
  }
 },{sceneName,excludedId,requiredId});
}
module.exports={dicePointerTarget};
