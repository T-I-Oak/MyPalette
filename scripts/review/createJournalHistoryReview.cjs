const fs = require('node:fs');
let main = fs.readFileSync('src/main.js', 'utf8')
    .replaceAll("from './", "from './src/").replaceAll("import './", "import './src/")
    .replaceAll("from '../../GameWorksOAK/", "from '../GameWorksOAK/");
main += `
const review = document.createElement('details'); review.id = 'journal-history-review';
review.innerHTML = '<summary>v' + version + ' 日誌履歴の検証</summary><p>ゲーム開始後、初日のロールを待って表示。全履歴・文言・代表作品ラベルの配置確認用合成結果です。保存済みの設定・記録は変更しません。</p><button id="history-show">日誌を表示</button><button id="history-reset">最初から確認</button><output id="history-message"></output>';
const style = document.createElement('style');
style.textContent = '#journal-history-review {position:fixed;bottom:0;left:0;z-index:var(--oak-layer-game);max-width:min(600px,95vw);background:#fff8e8;color:#302c28;padding:6px;font:14px/1.4 system-ui} #journal-history-review p {margin:4px} #journal-history-review button {margin:4px;padding:4px}';
document.head.append(style); document.body.append(review);
document.querySelector('#history-reset').onclick = () => location.reload();
document.querySelector('#history-show').onclick = async () => {
    if (!activeGame || activeGame.session.game.state.phase !== 'play' || activeGame.session.game.state.rollRequest || activePresentation.cards.busy) {
        document.querySelector('#history-message').textContent = '初日のロール完了を待ってください。'; return;
    }
    if (document.querySelector('.ResultScreen')) return;
    const { createRunJournal } = await import('./src/game/runJournal.js');
    const { emptyRecords, recordResultDetails } = await import('./src/game/personalRecords.js');
    const journal = createRunJournal();
    for (const id of ['A01', 'A02', 'A03', 'A04']) journal.request(1, { id, step: 0 });
    journal.progress(1, { id: 'A01', step: 1 }, 0);
    journal.progress(1, { id: 'A01', step: 2 }, 1);
    journal.progress(2, { id: 'A01', step: 0 }, 2);
    journal.progress(2, { id: 'A01', step: 1 }, 0);
    journal.progress(2, { id: 'A01', step: 2 }, 1);
    journal.progress(2, { id: 'A01', step: 1 }, 2);
    journal.decline(2, { id: 'A01', step: 1 });
    journal.request(3, { id: 'A01', step: 0 });
    journal.progress(3, { id: 'A01', step: 2 }, 0);
    journal.progress(3, { id: 'A01', step: 3 }, 2);
    const peak = { day: 3, value: 4, order: journal.nextOrder() };
    const result = { maxCredit: 4, day: 3, fame: 7, shipped: [{ id: 'A01', step: 3 }], journal: journal.snapshot(peak), definitions: activeGame.session.game.definitions };
    result.representativePaintings = recordResultDetails(emptyRecords(), result).entry.paintings;
    window.journalHistoryResult = structuredClone(result);
    review.open = false; resultScreen.begin(); await resultScreen.show(result);
};
`;
fs.writeFileSync('tmp_journal_history_main.js', main);
fs.writeFileSync('tmp_journal_history_review.html', fs.readFileSync('index.html', 'utf8').replace('/src/main.js', '/tmp_journal_history_main.js'));
console.log('tmp_journal_history_review.html / tmp_journal_history_main.js');
