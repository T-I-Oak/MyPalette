const fs=require('node:fs');
const {diceHitTestingFixture}=require('../lib/diceHitTestingFixture.cjs');
const {version}=require('../../package.json');
const guide=`<aside style="position:absolute;top:280px;left:10px;right:10px;font:14px/1.6 system-ui">
 <strong>DICE-01 v${version}：ダイスの選択判定</strong>
 <p>A＝赤いエアブラシ、B＝青いパステル、C＝星形の特殊面。見える部分をタップして選択・解除し、透明な余白や重なる場所でも狙った対象になるか、操作感を確認してください。押したまま動かすとドラッグできます。</p>
 <button id="reset">最初から</button> <button id="expand">パレット拡大</button> <button id="scale">表示倍率切替</button>
 <p id="status">選択なし</p><p>画面幅に合わせて縮小します。動きを減らす設定はブラウザー／OSの設定で切り替えられます。保存済みカード設定は変更しません。</p>
 </aside>`;
const controls=`<script type="module">
 await new Promise(resolve=>{const wait=()=>window.scene?resolve():requestAnimationFrame(wait);wait();});
 let small=false;
 const fit=()=>{document.querySelector('#host').style.transform='scale('+Math.min(1,(innerWidth-20)/536)*(small?.65:1)+')';};
 addEventListener('resize',fit);fit();
 document.querySelector('#reset').onclick=()=>location.reload();
 document.querySelector('#expand').onclick=()=>{for(let i=0;i<12;i++)scene.group.expandField();};
 document.querySelector('#scale').onclick=()=>{small=!small;fit();};
 const update=()=>{
  const id=window.taps.pop();
  if(id){const ids=new Set(scene.selected);if(ids.has(id))ids.delete(id);else ids.add(id);scene.setSelected([...ids]);
   document.querySelector('#status').textContent='最後に操作：'+id+' ／ 選択：'+([...ids].join('、')||'なし');}
  requestAnimationFrame(update);
 };update();
 </script>`;
fs.writeFileSync('tmp_dice_hit_testing_review.html','<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 diceHitTestingFixture()+guide+controls);
console.log('Created tmp_dice_hit_testing_review.html');
