const fs = require('node:fs');
const path = require('node:path');
const evidence = process.argv[2] || 'tmp_gallery_zoom_safe_area';
const relative = path.relative(process.cwd(), path.resolve(evidence));
if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw Error('Evidence must be inside the game repository.');
const report = JSON.parse(fs.readFileSync(`${evidence}/report.json`, 'utf8'));
if (!report.passed) throw Error('A passed screenshot report is required before generating the review.');
const cases = report.cases.filter(item => item.reducedMotion === 'reduce' && item.language === 'ja' && item.insets.left > 0)
    .map(({ entry, step, width, height, insets }) => ({ entry, step, width, height, insets,
        image: `${relative.replaceAll('\\', '/')}/${entry}-step${step}-${width}-${height}.png` }));
if (!cases.length) throw Error('No annotated screenshot cases in the supplied report.');
for (const item of cases) if (!fs.existsSync(item.image)) throw Error(`Missing screenshot: ${item.image}; supply the referenced screenshot.`);
const html = `<!doctype html>
<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>作品拡大 セーフエリア確認 v${report.version}</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:20px;background:#f4f1e9;color:#222;font:15px/1.6 system-ui,sans-serif}
main{max-width:1280px;margin:auto}h1{font-size:22px;margin:0 0 10px}p{margin:8px 0}
.controls{display:flex;flex-wrap:wrap;gap:16px;margin:16px 0}label{display:flex;align-items:center;gap:6px}select,button{font:inherit;padding:6px}
.legend{border:1px solid #777;background:#fff;padding:12px}.red{color:#9c1630}.green{color:#00613b}
.canvas-scroll{overflow:auto;padding:2px;background:#ddd;border:1px solid #777;max-height:80vh}
.canvas{position:relative;flex:none;margin:auto}.canvas img{display:block;width:100%;height:100%}
.overlay{position:absolute;inset:0;pointer-events:none}.overlay[hidden]{display:none}
.zone{position:absolute;background:repeating-linear-gradient(135deg,#ec174044 0px,#ec174044 6px,#ec174078 6px,#ec174078 8px)}
.top{top:0;left:0;right:0}.bottom{bottom:0;left:0;right:0}.left{left:0}.right{right:0}
.usable{position:absolute;border:2px dashed #00e78c;box-shadow:0 0 0 1px #003b25}
output{display:block;margin:10px 0;font-weight:bold}.note{font-size:13px}
</style>
<main>
<h1>作品拡大のセーフエリア確認 <span>v${report.version}</span></h1>
<div class="legend">
<p class="red"><strong>赤い斜線帯：操作ボタンを置かない外周の除外領域</strong>（模擬 safe-area-inset）。</p>
<p class="green"><strong>緑の破線：有効領域の境界。</strong>「カード表示」「戻る」と右上の設定ボタンなど、操作対象の全体をこの内側に置きます。設定ボタンは周囲のクリック可能な範囲も含めて検証します。</p>
<p>絵画・額縁・銘板・統計欄は、外周余白と操作列を除いた展示領域へ配置します。完成リボンは赤い帯や余白に重なっても、画面内に全体が見えていれば許容します。</p>
</div>
<div class="controls">
<label>入口<select id="entry"><option value="gallery">ギャラリー</option><option value="ranking">個人ランキング</option></select></label>
<label>作品<select id="step"><option value="3">完成（リボンあり）</option><option value="0">未完成</option></select></label>
<label>画面サイズ<select id="size"></select></label>
<label><input id="show" type="checkbox" checked>外周領域・境界を表示</label>
</div>
<output id="condition"></output>
<div class="canvas-scroll"><div class="canvas"><img id="capture" alt="作品拡大表示の検証スクリーンショット">
<div class="overlay" aria-hidden="true"><div class="zone top"></div><div class="zone right"></div><div class="zone bottom"></div><div class="zone left"></div><div class="usable"></div></div>
</div></div>
<p class="note">分離Edge ${report.browser}で撮影した合成記録の検証画像です。表示は1 CSS px＝1画像pxです。画像内のボタンは操作できません。外周はenv値を置換した模擬条件であり、実端末の確認結果ではありません。確認ページは保存済み設定・評価データにアクセスしません。</p>
</main>
<script>
const cases = ${JSON.stringify(cases)};
const entry=document.querySelector('#entry'), step=document.querySelector('#step'), size=document.querySelector('#size');
for(const [width,height] of ${JSON.stringify([...new Map(cases.map(item => [`${item.width}x${item.height}`, [item.width, item.height]])).values()])}){
    const option=document.createElement('option');option.value=width+'x'+height;option.textContent=width+' × '+height;size.append(option);
}
size.value='667x375';
function render(){
    const item=cases.find(item=>item.entry===entry.value&&item.step===Number(step.value)&&item.width+'x'+item.height===size.value);
    const {width,height,insets}=item, canvas=document.querySelector('.canvas');canvas.style.width=width+'px';canvas.style.height=height+'px';
    document.querySelector('#capture').src=item.image;
    document.querySelector('#condition').textContent=width+' × '+height+' CSS px ／ 外周除外領域：上 '+insets.top+'・右 '+insets.right+'・下 '+insets.bottom+'・左 '+insets.left+' px';
    for(const side of ['top','bottom'])document.querySelector('.zone.'+side).style.height=insets[side]+'px';
    for(const side of ['left','right'])Object.assign(document.querySelector('.zone.'+side).style,{width:insets[side]+'px',top:insets.top+'px',bottom:insets.bottom+'px'});
    Object.assign(document.querySelector('.usable').style,Object.fromEntries(Object.entries(insets).map(([side,value])=>[side,value+'px'])));
}
entry.onchange=step.onchange=size.onchange=render;
document.querySelector('#show').onchange=event=>document.querySelector('.overlay').hidden=!event.target.checked;
render();
</script></html>`;
fs.writeFileSync('tmp_gallery_zoom_safe_area_review.html', html);
console.log(`Created tmp_gallery_zoom_safe_area_review.html (${cases.length} annotated evidence views, v${report.version})`);
