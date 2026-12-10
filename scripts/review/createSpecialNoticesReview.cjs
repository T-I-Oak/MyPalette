const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const version = require('../../package.json').version;
const file = path.resolve(__dirname, '../../tmp_special_notices_review.html');
const source = `
import './src/game/card.css';
import {initializeAppVersion} from './src/version.js';initializeAppVersion();
import {Game} from './src/game/engine.js';
import {loadSettings} from './src/settingsStorage.js';
import {createSpecialNoticeCases} from './scripts/lib/specialNoticesReviewFixture.js';
import {specialNoticeEffects} from './src/game/specialNoticeEffects.js';
import {createEffectNoticeGroups} from './src/game/effectNoticeGroups.js';
import {createEffectNotices} from './src/game/effectNotices.js';
import {effectBody,releasePaintingIcons} from './src/cardIcons.js';
import {paintingBlock} from './src/game/paintingBlock.js';
import {displayLabel} from './src/effectCatalog.js';
import {describeEffect} from './src/cardSummary.js';
import {cardMessages} from './src/game/cardMessages.js';
import './src/ui/theme.css';import './src/ui/textures.css';
const cases=createSpecialNoticeCases(),settings=(await loadSettings()).document;
const select=document.querySelector('#case'),mode=document.querySelector('#timing'),preview=document.querySelector('#preview');
for(const [i,c]of cases.entries()){const o=document.createElement('option');o.value=c.id;o.textContent=(i+1)+'/'+cases.length+' '+c.title;select.append(o);}
let events=[],notices;
window.specialNoticeReview={cases,version:'${version}'};
function update(){
 notices?.dispose();notices=null;
 const c=cases.find(c=>c.id===select.value),game=new Game(settings,()=>.23),s=game.state;
 document.querySelector('#case-id').textContent='ケース: '+c.title+'（'+(mode.value==='immediate'?'即時適用':'日末')+'）';
 s.effectNotices=[];
 s.dice=c.faces.map((face,i)=>({id:'D'+(i+1),lifetime:'permanent',used:c.used.includes(i),current:0,faces:Array.from({length:6},()=>({special:face}))}));
 if(mode.value==='immediate')game.run(game.effects([{type:'activateSpecialFaces'}],'play'));else game.endDay();
 events=structuredClone(s.effectNotices);
 const expected=mode.value==='immediate'?[c.expected]:[c.expected.filter(e=>e.type!=='changeFame'),c.expected.filter(e=>e.type==='changeFame')].filter(e=>e.length);
 const collector=createEffectNoticeGroups(),groups=collector.collect(events);collector.dispose();
 const actual=groups.map(g=>g.timing==='special'?specialNoticeEffects(g.effects):g.children.flatMap(child=>specialNoticeEffects(child.effects)));
 const expectedGroups=expected;
 document.querySelector('#result').textContent=JSON.stringify(actual)===JSON.stringify(expectedGroups)?'期待結果と一致':'期待結果と不一致';
 document.querySelector('#source').textContent=c.faces.map((face,i)=>displayLabel(face)+(c.used.includes(i)?'［使用済み・除外］':'')).join(' ／ ');
 document.querySelector('#expected').textContent=expected.flat().map(describeEffect).join(' ／ ')||'特殊面の対象効果なし';
 releasePaintingIcons(preview);preview.replaceChildren();
 const text=cardMessages();
 for(const group of groups){
  const container=document.createElement('div');container.className='EffectNoticeGroup';
  for(const event of [group,...group.children]){
   if(!event.effects.length)continue;
   const effects=event.timing==='special'?specialNoticeEffects(event.effects):event.effects;
   const block=paintingBlock(event.timing,effectBody(effects),event.timing==='special'?'★':text[event.timing]);
   block.classList.add('EffectNotice','texture-paper');container.append(block);
  }
  preview.append(container);
 }
 if(!groups.length)preview.textContent='通知なし';
 Object.assign(window.specialNoticeReview,{current:c,events,actual,expected:expectedGroups,groups});
 document.querySelector('#previous').disabled=select.selectedIndex===0;
 document.querySelector('#next').disabled=select.selectedIndex===cases.length-1;
}
select.onchange=mode.onchange=update;
document.querySelector('#previous').onclick=()=>{select.selectedIndex--;update();};
document.querySelector('#next').onclick=()=>{select.selectedIndex++;update();};
document.querySelector('#replay').onclick=()=>{notices?.dispose();notices=createEffectNotices(document.body);notices.sync({effectNotices:structuredClone(events)},false);};
window.addEventListener('pagehide',()=>{notices?.dispose();releasePaintingIcons(preview);},{once:true});
update();
`;
const hash = crypto.createHash('sha256').update(source).digest('hex').slice(0, 12);
fs.writeFileSync(file.replace(/\.html$/, '.js'), source, 'utf8');
fs.writeFileSync(file, `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>特殊面の全パターン確認 ${version}</title>
<style>body{margin:0;padding:16px;background:var(--ui-surface);color:var(--ui-text);font:16px/1.6 system-ui}header,section{max-width:1000px;margin:0 auto 18px}h1{font-size:22px;margin:0}select,button{font:inherit;max-width:100%}#case{display:block;width:100%}#preview{display:grid;gap:18px;justify-items:center;margin:20px 0}#preview .EffectNoticeGroup{grid-area:auto}p{overflow-wrap:anywhere;margin:8px 0}details{margin:12px 0}#result{font-weight:bold}</style>
<body class="theme-atelier"><header><h1>特殊面の全パターン確認 — v${version}</h1><p>全10種類・代表個数1/2/3/10・異種の全45組・全種混在・使用済み除外・対象なし。計90ケースを即時適用／日末で比較します。保存設定は変更しません。</p>
<select id="case" aria-label="確認ケース"></select><button id="previous">前へ</button><button id="next">次へ</button>
<label>表示経路<select id="timing"><option value="immediate">即時適用（親＋内容を1セット）</option><option value="dayEnd">日末（単独通知）</option></select></label><button id="replay">実際のトーストを再生</button>
<p id="case-id"></p><p id="result"></p><details open><summary>入力と期待結果</summary><p>入力：<span id="source"></span></p><p>期待：<span id="expected"></span></p></details></header>
<section><p>静止表示（時間をかけてアイコンと合計値を比較できます）：</p><div id="preview"></div></section>
<script type="module" src="./tmp_special_notices_review.js?v=${hash}"></script></body></html>`, 'utf8');
console.log(file);
