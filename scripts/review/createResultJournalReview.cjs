const fs = require('node:fs');
let main = fs.readFileSync('src/main.js', 'utf8')
    .replaceAll("from './", "from './src/").replaceAll("import './", "import './src/")
    .replaceAll("from '../../GameWorksOAK/", "from '../GameWorksOAK/");
main += `
const review = document.createElement('details');
review.id = 'result-review';
review.innerHTML = '<summary>v' + version + ' 日誌の検証</summary><p>正式入口の「ゲーム開始」で初日のロールを待ってから操作。多数枚は配置確認用の合成結果です。</p><select id="result-count">' + [0,1,2,3,20,44].map(n=>'<option>'+n+'</option>').join('') + '</select><select id="result-images" aria-label="画像の検証条件"><option value="normal">画像：通常</option><option value="failed">画像：1枚取得失敗（検証用）</option></select><button id="result-prepare">検証用の日誌を表示</button><button id="result-reset">最初から確認</button><output id="result-review-message"></output>';
const style = document.createElement('style');
style.textContent = '#result-review {position:fixed;bottom:0;left:0;z-index:var(--oak-layer-game);max-width:min(600px,95vw);background:#fff8e8;color:#302c28;padding:6px;font:14px/1.4 system-ui} #result-review p {margin:4px} #result-review button,#result-review select {margin:4px;padding:4px}';
document.head.append(style); document.body.append(review);
document.querySelector('#result-reset').onclick=()=>location.reload();
document.querySelector('#result-prepare').onclick=async()=>{
    const message=document.querySelector('#result-review-message');
    if(!activeGame || activeGame.session.game.state.phase!=='play' || activeGame.session.game.state.rollRequest || activePresentation.cards.busy) {
        message.textContent='ゲーム開始後、初日のロール完了を待ってください。'; return;
    }
    if(document.querySelector('.ResultScreen')) {message.textContent='終了してからゲームを開始してください。';return;}
    const {createRunJournal}=await import('./src/game/runJournal.js');
    const {emptyRecords,recordResultDetails}=await import('./src/game/personalRecords.js');
    const game=activeGame.session.game,count=Number(document.querySelector('#result-count').value);
    const records=createRunJournal(),cards=Object.keys(game.definitions).slice(0,count);
    for(const card of game.state.hand) records.request(1,{...card,step:0});
    cards.forEach((id,i)=>{records.request(1+i%4,{id,step:0});records.progress(2+i%4,{id,step:3},0);});
    records.progress(2,{id:Object.keys(game.definitions)[44],step:2},0);
    const peak = count ? { day: 5, value: 3 + count, order: records.nextOrder() } : null;
    review.open=false;
    resultScreen.begin();
    const result={day:7,fame:count*7,shipped:cards.map(id=>({id,step:3})),journal:records.snapshot(peak),definitions:game.definitions};
    result.representativePaintings=recordResultDetails(emptyRecords(),result).entry.paintings;
    const showing=resultScreen.show(result);
    if(document.querySelector('#result-images').value==='failed') {
        const image=document.querySelector('.JournalPainting, .JournalThumbnail img');
        image.src='./assets/paintings/__review_missing_image__.png';
    }
    await showing;
    message.textContent='表紙・日誌・カード参照・設定と終了を確認';
};
`;
fs.writeFileSync('tmp_result_journal_main.js', main);
fs.writeFileSync('tmp_result_journal_review.html', fs.readFileSync('index.html', 'utf8').replace('/src/main.js', '/tmp_result_journal_main.js'));
console.log('tmp_result_journal_review.html / tmp_result_journal_main.js');
