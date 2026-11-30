const fs = require('node:fs');
const settings = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8'));
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<body class="theme-atelier texture-layout"><main class="LayoutScreen"><button id="toggle" class="PanelToggle"></button></main>
<aside style="position:fixed;top:8px;right:8px;z-index:100;background:#fff9e8;padding:12px;max-width:280px;font:14px system-ui">
<strong>絵のサイズ確認 <span id="version"></span></strong><p>通常の描画・描き換え処理を使う確認画面です。ゲーム進行と保存データは変更しません。</p>
<select id="artwork"></select><select id="step"><option value="0">0→1</option><option value="1">1→2</option><option value="2">2→3</option></select>
<p><button id="paint">描き換え</button> <button id="restore">カードへ戻す</button></p>
<label>固定倍率 <select id="scale"><option>1</option><option>0.7</option><option>1.3</option></select></label>
<p id="status"></p><p>描き換え後のカードの絵</p><div id="source" style="width:240px;max-width:100%"></div>
</aside><script type="module">
import {createLayoutScreen} from './src/ui/screenLayout/createLayoutScreen.js';
import {createPlayPresentation} from './src/game/playPresentation.js';
import {paintingPreview} from './src/game/easel/paintingPreview.js';
import {Card} from './src/game/Card.js';
import {releasePaintingIcons} from './src/cardIcons.js';
import {initializeAppVersion} from './src/version.js';
import './src/ui/theme.css';import './src/ui/layout.css';import './src/ui/textures.css';
import './src/ui/states.css';import './src/ui/screenLayout/layout.css';
const definitions=${JSON.stringify(settings.cards)};
const select=document.querySelector('#artwork'), stepSelect=document.querySelector('#step'), status=document.querySelector('#status');
for(const definition of definitions){const option=document.createElement('option');option.value=definition.id;option.textContent=definition.id+' '+definition.name;select.append(option);}
document.querySelector('#version').textContent='v'+initializeAppVersion();
const screen=createLayoutScreen(document.querySelector('main'),document.querySelector('#toggle'));
const area=screen.areas.get('play'),play=createPlayPresentation(area,area.canvas,()=>screen.render());
let card, definition, controller, hasCanvas=false;
play.bindScene({opacity(id,value){card.element.style.opacity=value;},component(){return card;},showStep(id,step){card.setFace(definition,step,step,()=>{});}});
screen.subscribe(()=>play.update());
const buttons=[...document.querySelectorAll('aside button,aside select')];
function reset(){
 controller?.abort();if(card)releasePaintingIcons(card.element);play.reset();hasCanvas=false;
 definition=definitions.find(c=>c.id===select.value);card=new Card(definition.id);
 const step=Number(stepSelect.value);card.setFace(definition,step,step,()=>{});
 const section=document.createElement('section');section.innerHTML='<div class="GameCardAreaContent"><div class="GameCardSlot"><div class="GameCardActions"></div></div></div>';
 section.querySelector('.GameCardSlot').append(card.element);
 play.present(section,{field:[{id:definition.id,step}]});play.begin();play.finish();play.update();
 const reference=new Card(definition.id);reference.setFace(definition,step+1,step+1,()=>{});
 const artwork=reference.element.querySelector('.PaintingArtwork');artwork.style.margin='0';
 document.querySelector('#source').replaceChildren(artwork);releasePaintingIcons(reference.element);
 status.textContent=definition.id+' Step '+step+'→'+(step+1)+' / 合成画像1536×1024 / カンバス幅1.3';
}
select.onchange=stepSelect.onchange=reset;
document.querySelector('#scale').onchange=event=>screen.setFixedScale(Number(event.target.value));
document.querySelector('#paint').onclick=async()=>{
 reset();buttons.forEach(b=>b.disabled=true);controller=new AbortController();
 try{const step=Number(stepSelect.value),id=definition.id;
 const [before,after]=await Promise.all([paintingPreview(id,step),paintingPreview(id,step+1)]);
 await play.fadeOut(id,before,controller.signal);hasCanvas=true;
 await play.repaint(id,before,after,controller.signal,1560);
 status.textContent=id+' Step '+step+'→'+(step+1)+' / 描き換え完了 / '+after.width+'×'+after.height;
 }catch(error){status.textContent=error.message;}finally{buttons.forEach(b=>b.disabled=false);}
};
document.querySelector('#restore').onclick=async()=>{if(!hasCanvas)return;buttons.forEach(b=>b.disabled=true);try{await play.fadeIn(definition.id,null,Number(stepSelect.value)+1,controller.signal);hasCanvas=false;}finally{buttons.forEach(b=>b.disabled=false);}};
reset();window.paintingReview={screen,play};
</script>`;
// A separate module avoids Vite retaining an older HTML inline-module proxy.
const [markup, moduleSource] = html.split('<script type="module">');
fs.writeFileSync('tmp_painting_size_review.js', moduleSource.replace(/<\/script>$/, ''));
fs.writeFileSync('tmp_painting_size_review.html', markup + '<script type="module" src="./tmp_painting_size_review.js"></script>');
console.log('Created tmp_painting_size_review.html (all 45 artworks, all 3 transitions; saved settings unchanged)');
