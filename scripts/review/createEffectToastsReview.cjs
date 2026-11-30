const fs = require('node:fs');
const path = require('node:path');
const version = require('../../package.json').version;
const file = path.resolve(__dirname, '../../tmp_effect_toasts_review.html');
const html = `<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MP40-10 通知確認 ${version}</title>
<style>html,body{margin:0;height:100%;overflow:hidden}body{display:flex;flex-direction:column;align-items:center}
main.LayoutScreen{flex:1;min-height:0;height:0;width:100%}aside{align-self:stretch;background:#fff4c9;padding:6px;font:13px/1.4 system-ui}p{margin:2px}</style>
<body class="theme-atelier texture-layout GameBrowserSurface">
<main class="LayoutScreen"><button id="panel-toggle" class="PanelToggle" type="button"></button></main>
<aside><p>MP40-10 / ${version}：開始後「ケースを準備」→任意の手札に着手。連続6件は「ケースを準備」だけで再生します。通知中も次の操作を続けてください。保存設定は変更しません。</p>
<select id="mode"><option value="simple">単発・複数効果</option><option value="burst">連続6件（表示確認用イベント）</option><option value="reroll">リロール選択</option><option value="stock">ストック取得</option><option value="exchange">手札交換</option><option value="special">特殊面</option></select>
<button id="prepare" disabled>ケースを準備</button><button id="width">A/B幅切替</button><button id="restart">最初から</button>
<label>固定倍率<select id="scale"><option>1</option><option>0.75</option><option>1.25</option></select></label>
<p id="status"></p></aside>
<script type="module">
import {initializeAppVersion} from './src/version.js'; initializeAppVersion();
import {createLayoutScreen} from './src/ui/screenLayout/createLayoutScreen.js';
import {createLayoutPresentation} from './src/game/layoutPresentation.js';
import {createEffectNotices} from './src/game/effectNotices.js';
import {mountGame} from './src/game/view.js';
import {loadSettings} from './src/settingsStorage.js';
import './src/ui/browserInteraction.css';import './src/ui/theme.css';import './src/ui/layout.css';
import './src/ui/textures.css';import './src/ui/states.css';import './src/ui/screenLayout/layout.css';
const settings=structuredClone((await loadSettings()).document);
for(const card of settings.cards)for(const step of card.steps){step.playEffects=[];step.achievementEffects=[];}
const root=document.querySelector('main'),screen=createLayoutScreen(root,document.querySelector('#panel-toggle'));
const presentation=createLayoutPresentation(screen),mounted=mountGame(root,settings,presentation);
window.toastReview={mounted,screen,presentation,version:'${version}'};
let preview, burstTimer;
document.querySelector('#prepare').onclick=()=>{
 clearInterval(burstTimer);preview?.dispose();preview=null;
 const g=mounted.session.game,mode=document.querySelector('#mode').value;
 const effects={simple:[{type:'changeFame',amount:2},{type:'gainRerolls',count:1}],burst:[{type:'gainRerolls',count:1}],reroll:[{type:'reroll'}],stock:[{type:'gainStockCards',count:1}],exchange:[{type:'exchangeCards',count:1}],special:[{type:'activateSpecialFaces'}]}[mode];
 for(const c of g.state.hand)g.step(c).playEffects=structuredClone(effects);
 if(mode==='special')g.state.dice.forEach(d=>{d.faces[d.current]={special:'fame1'};});
 if(mode==='burst'){
  preview=createEffectNotices(root);let id=0;
  const emit=()=>{id++;preview.sync({effectNotices:[{id,timing:'play',effects:[{type:'changeFame',amount:id}]}]},false);if(id===6)clearInterval(burstTimer);};
  emit();burstTimer=setInterval(emit,700);
  document.querySelector('#status').textContent='連続6件を0.7秒間隔で表示しています。前の通知が上へ戻る動きを確認してください。';return;
 }
 document.querySelector('#status').textContent='準備済み：任意の手札に着手してください。';
};
document.querySelector('#width').onclick=()=>{root.style.maxWidth=root.style.maxWidth?'':'390px';};
document.querySelector('#scale').onchange=e=>screen.setFixedScale(Number(e.target.value));
document.querySelector('#restart').onclick=()=>location.reload();
const timer=setInterval(()=>{const s=mounted.session.game.state;
 document.querySelector('#prepare').disabled=s.phase!=='play'||!!mounted.session.game.task||presentation.cards.busy;
},200);
window.addEventListener('pagehide',()=>{clearInterval(timer);clearInterval(burstTimer);preview?.dispose();mounted.dispose();},{once:true});
</script></body></html>`;
const [before, moduleText] = html.split('<script type="module">');
const [source, after] = moduleText.split('</script>');
const hash = require('node:crypto').createHash('sha256').update(source).digest('hex').slice(0, 12);
fs.writeFileSync(file.replace(/\.html$/, '.js'), source, 'utf8');
fs.writeFileSync(file, before + '<script type="module" src="./tmp_effect_toasts_review.js?v=' + hash + '"></script>' + after, 'utf8');
console.log(file);
