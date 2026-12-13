const fs = require('node:fs');
const { diceListReviewFixture } = require('../lib/diceListReviewFixture.cjs');
let html = diceListReviewFixture();
const setup = `<script>
const mode=new URLSearchParams(location.search).get('images')||'normal';
if(['pending','decode'].includes(mode)){
    const decode=HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode=function(){
        if(!this.src.includes('/assets/paintings/'))return decode.call(this);
        return mode==='pending'?new Promise(()=>{}):Promise.reject(new DOMException('Review decode','EncodingError'));
    };
}
const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
let requestId=0;
Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(value){
    if(mode==='timeout'&&String(value).includes('/assets/paintings/'))value+='?request='+requestId++;
    const fail=mode==='all'||mode==='partial'&&String(value).includes('/A01-');
    src.set.call(this,fail&&String(value).includes('/assets/paintings/')?'./assets/paintings/__missing__.png':value);
}});
</script>`;
html=html.replace('<body',setup+'<body');
html=html.replace('<!-- review-case-controls -->',`<strong>絵画画像の先読みと代替画像</strong>
<select id="image-mode"><option value="normal">通常</option><option value="partial">A01のみ失敗</option><option value="all">全画像失敗</option><option value="pending">decode未完了（共通期限後に代替画像）</option><option value="decode">decode失敗（代替画像）</option></select>
<button id="painting-prepare">A01 Step2を準備</button><button id="painting-journal">日誌を表示</button>
<span>準備→A01を着手→赤い筆ダイスを選択→達成。カード面で詳細。日誌の終了で再開始。</span>`);
const extra = `
import {createResultScreen} from './src/game/resultScreen.js';
const modeSelect=document.querySelector('#image-mode');
modeSelect.value=new URLSearchParams(location.search).get('images')||'normal';
modeSelect.onchange=()=>{location.search='images='+modeSelect.value;};
const idle=()=>{const s=review.session.game.state;return s.phase==='play'&&!s.rollRequest&&!reviewPresentation.cards.busy;};
document.querySelector('#painting-prepare').onclick=()=>{
    if(!idle())return;
    const g=review.session.game,s=g.state,id='A01';
    const all=[...s.deck,...s.hand,...s.field,...s.discard,...s.shipped,...Object.values(s.stocks).flat()];
    const target=all.find(c=>c.id===id);target.step=2;
    for(const area of ['deck','hand','field','discard','shipped'])s[area]=s[area].filter(c=>c!==target);
    for(const grade of ['A','B','C']){s.stocks[grade]=s.stocks[grade].filter(c=>c!==target);s.public[grade]=s.stocks[grade][0]?.id??null;}
    s.hand.unshift(target);
    for(const die of s.dice){die.used=false;die.current=0;die.faces=Array.from({length:6},()=>({color:'red',material:'brush'}));}
    g.definitions[id].steps[2].goals=[{color:'red',material:'brush'}];
    reviewPresentation.cards.adopt(s);reviewRefresh();
};
let journal;
document.querySelector('#painting-journal').onclick=()=>{
    if(!idle()||journal)return;
    const g=review.session.game;
    journal=createResultScreen(root,{onExit(){journal.dispose();journal=null;review.dispose();reviewPresentation.dispose();location.reload();}});
    journal.show({day:3,fame:9,shipped:[{id:'A01',step:3},{id:'A02',step:3},{id:'A03',step:3}],definitions:g.definitions,representativePaintings:[{id:'A01',step:3}],
        journal:{requests:[{day:1,order:1,card:{id:'A01',step:0}}],progress:[{day:2,order:2,fromStep:2,card:{id:'A01',step:3}}],declines:[],credit:null}});
};
`;
const index=html.lastIndexOf('</script>');html=html.slice(0,index)+extra+html.slice(index);
fs.writeFileSync('tmp_painting_images_review.html',html);
console.log('tmp_painting_images_review.html');
