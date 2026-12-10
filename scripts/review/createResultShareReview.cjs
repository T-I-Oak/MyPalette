const fs = require('node:fs');
require('./createResultJournalReview.cjs');
let main = fs.readFileSync('tmp_result_journal_main.js', 'utf8')
    .replace('[0,1,2,3,20,44]', '[0,1,3,45]')
    .replace('MP40-07 / v', 'SHARE-01 / v');
main += `
const mode = document.createElement('select'); mode.id = 'share-review-mode';
mode.innerHTML = '<option value="real">共有：実際の端末機能</option><option value="copy">共有：コピー完了の案内（模擬）</option><option value="denied">共有：権限拒否（模擬）</option><option value="unsupported">共有：非対応（模擬）</option><option value="sending">共有：処理中（模擬）</option><option value="prepare-failed">共有：画像生成失敗（模擬）</option><option value="preparing">共有：画像準備中・期限失敗（模擬）</option>';
review.querySelector('p').after(mode);
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const decode = HTMLImageElement.prototype.decode;
mode.addEventListener('change', () => {
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor); else delete navigator.clipboard;
    HTMLImageElement.prototype.decode = decode;
    if (mode.value === 'copy') Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async () => {} } });
    if (mode.value === 'denied') Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async () => { throw new DOMException('Review denial', 'NotAllowedError'); } } });
    if (mode.value === 'unsupported') Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    if (mode.value === 'sending') Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: () => new Promise(() => {}) } });
    if (['prepare-failed', 'preparing'].includes(mode.value)) HTMLImageElement.prototype.decode = function() {
        if (this.classList.contains('ResultShareLogo')) return mode.value === 'preparing' ? new Promise(() => {}) : Promise.reject(Error('Review decode failure'));
        return decode.call(this);
    };
});
`;
fs.writeFileSync('tmp_result_share_main.js', main);
fs.writeFileSync('tmp_result_share_review.html', fs.readFileSync('index.html', 'utf8').replace('/src/main.js', '/tmp_result_share_main.js'));
console.log('tmp_result_share_review.html / tmp_result_share_main.js');
