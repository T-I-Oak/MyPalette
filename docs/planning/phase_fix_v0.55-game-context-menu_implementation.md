# ゲーム画面全体の標準コンテキストメニュー抑止：実装報告

## 実装結果

- 対象はUI-BROWSER-01、バージョンは0.55.0。package.jsonとpackage-lock.jsonを更新した。正式入口のタイトル表示でもv0.55.0を検証した。
- `browserInteraction.js`に`preventBrowserContextMenu(surface)`を追加し、main.jsでbodyへ一度登録する。capture段階のcontextmenuとネイティブdragstartだけをキャンセルする。body外へ出ない動的UI・トップレイヤーにも適用される。
- 解放関数で両イベント購読を解除し、既存ズーム抑止とともにHMRで解放する。ゲーム終了・再開始ごとの登録はない。
- bodyのGameBrowserSurfaceと子孫へ選択・Safari callout抑止を適用する。画像・リンクのWebKitネイティブドラッグも抑止する。bodyからの継承だけでは標準dialogの文字選択が残るため、低詳細度の子孫指定を用いる。
- TitleNoticeにGameBrowserTextを付け、案内のコピーを許可する。文字入力inputの7型、textarea、編集可能なcontenteditableも例外とする。checkbox/radio/range/buttonは例外にしない。
- パレット固定操作・ダイスリストにあった個別contextmenu購読を除去した。正式ゲーム本体の共通処理へ集約し、個別UIの生成・破棄による購読増加を避ける。
- pointer/touch/click/wheel/キー/IME/copy/pasteへの新しい抑止は追加していない。既存のズーム抑止・ダイスのPointer Events処理・内部スクロール指定を維持した。
- 実装仕様14と検証手順を更新した。要求仕様、標準dialogの置換、共通GameWorksOAKは変更していない。

## 対象領域と例外の調査

| 領域 | イベント経路・方法 | 確認結果 |
| --- | --- | --- |
| タイトル、開始ボタン・準備状態、ロゴ・作品画像 | LayoutScreen→body、共通JS/CSS | タイトルの合成contextmenu/dragstart、実右クリックを確認。準備中も同じDOMに適用されることをソースで確認。 |
| 終了画面、タイトル復帰、再開始 | LayoutScreen→body | 開発版で終了コールバックを直接呼び、終了UIと復帰・再開始後の抑止を確認。通常の日末から終了するゲームロジック全体をこの検証の確認済み範囲とはしない。 |
| 情報、パレット、ダイス本体・結果、手札、プレイ、ストック、デッキ、捨て札、ボード、固定操作 | LayoutArea/カードシーン/固定倍率層→body | 全LayoutArea、PaintingCard、DiceViewport、PaletteViewport、固定操作の合成キャンセル/CSSとパレット実右クリックを確認。A/Bと固定倍率でも確認。 |
| ダイスリストと結果・全6面、選択UI | ゲーム内ホスト→body | 正式入口で開閉タップと各面の抑止を確認。既存検証と共通抑止を追加した検証用コピーで選択・ドラッグ・内部スクロール・全行到達を確認。 |
| カード詳細・詳細内カード | LayoutScreen直下、または選択dialog配下→body | 正式入口の詳細で抑止と閉じる操作、カード操作検証で詳細・着手・返却・取得を確認。 |
| GameChoice（既存標準dialog）、独自リロール確認 | root内、トップレイヤーでもDOM上はbody配下 | ソースで経路を確認。正式入口内で検証専用dialogをbodyへ生成してshowModalし、dialogとbuttonの抑止/CSSを確認。実際の全効果を発生させた網羅検証ではない。 |
| 効果通知・説明等の動的UI | EffectNoticeLayerはbody直下、その他はゲーム内ホスト | ソースでbody境界に含まれることを確認。通知の全種類・表示中の実右クリックまでは今回の自動確認に含めない。 |
| TitleNotice | GameBrowserText | 問い合わせ時のコピーに必要。contextmenuがキャンセルされず、選択可能なCSSであることを確認。Safariでの文字選択はオーナー確認。 |
| 文字入力欄、textarea、編集可能contenteditable | 共通処理の明示的例外 | 正式ゲームの現行UIに文字入力欄はない。検証用textareaで実Ctrl+C/Vの往復、contenteditable内spanで標準操作許可とCSSを確認。OSのIME実操作は未確認。選択用checkboxは抑止対象として別途検証。 |
| タイトルのGameWorks OAKリンク | 標準メニュー・ネイティブdragは抑止、click/tap維持 | 既存ブラウザー検証で通常タップからリンク先が開くことを確認。 |
| dev.html、ポータル | 適用外 | main.jsの共通処理を登録しない。既存検証でdev.htmlにGameBrowserSurfaceがないことを確認。 |

## 検証環境

- 実施日: 2026-12-04（日本時間）。Edge 158.0.4370.33、Playwright Chromiumドライバー、Windows。
- Playwright: `C:/Users/tioak/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`を`MYPALETTE_PLAYWRIGHT_MODULE`に指定した。
- 既存の`http://127.0.0.1:3000/MyPalette/`を利用した。待受PID 55472とHTTP 200を確認した。常用サーバーの起動・停止・再起動はしていない。
- 通常サンドボックスのHTTP確認はソケット権限制限で失敗し、許可された昇格実行で接続できた。接続不可をサーバー停止とは扱わなかった。
- 本番成果物は`installBuiltAssetRoutes`を利用し、同じ既存Originの検証ブラウザー内だけでdistを配信した。別サーバーを起動せず、dev.htmlを要求しない。previewの公開結果は後述する。

## コマンドと結果

| コマンド | 結果と範囲 |
| --- | --- |
| `node --test tests/implementation/ui/browserInteraction.test.js` | 3件成功。入力型の区別、編集対象、標準menu/dragのみの抑止、通常イベント、解放・再登録、既存ズーム抑止。 |
| `npm.cmd test` | 最終実装で331件成功、失敗0。 |
| `npm.cmd run build` | 最終実装で成功。Vite 7.3.7、150モジュール。 |
| `node scripts/check/checkGameContextMenu.cjs` | 通常／動きを減らす、1200×800(A)・800×1200(B)、固定倍率0.65/1/1.2で成功。実右クリック・リスト開閉タップ、入力欄の実コピー/貼付け、選択例外、checkbox抑止、画像・リンクのdragキャンセル、カード詳細、トップレイヤー、終了UI・復帰・再開始を確認。 |
| `MYPALETTE_VERIFY_DIST=1`を設定して同スクリプト | 本番成果物でも両motion設定とA/Bで成功。固定倍率は実画面からの自動値。内部APIの観測口を作らず、固定倍率の明示指定と終了コールバック呼出しは省く。 |
| `node scripts/check/checkBrowserInteraction.cjs` | 成功。ピンチ/ダブルタップ抑止、通常touchイベント、実タップ、内部スワイプスクロール、リンクの通常タップ、A/B、dev.htmlの適用外を確認。 |
| `node scripts/check/checkDiceDrag.cjs` | 成功。ダイス本体・フロートアイコンのドラッグ、境界、全体ロール中のロック、A/B、出目維持、Chromium合成タッチ。正式入口なので共通抑止が有効。 |
| `node scripts/check/checkDiceList.cjs` | 初回は行49のパレット側選択解除で失敗。ソース変更なしの再実行でreduce/no-preferenceとも成功。固定座標によるクリックと描画タイミングの影響を疑うが、原因は断定しない。 |
| `node scripts/check/tmp_checkDiceList.cjs` | 下記の検証専用コピー。共通抑止を追加した状態でreduce/no-preferenceとも成功。選択同期、全6面、内部スクロール、タッチ、A/B・固定倍率を確認。 |
| `node scripts/check/checkDiceSelection.cjs` | 初日の待機でtimeout。独自入口がバージョンを初期化しない問題を調査した。 |
| `node scripts/check/checkCardInteraction.cjs` | 共通EnvのgetMajorVersionで未設定値のsplitによるTypeError、その後カード待機timeout。独自入口にinitializeAppVersion呼出しがない。 |
| `node scripts/check/tmp_checkDiceSelection.cjs` | 独自入口へバージョン初期化と共通抑止を追加したコピーで成功。アイコン/本体の選択・解除、達成消費、drag後の選択抑止、押下時間、resizeを確認。 |
| `node scripts/check/tmp_checkCardInteraction.cjs` | 同様の検証専用コピーで成功。独自詳細、フォーカス、背面操作復帰、着手・返却・取得・交換・発注を確認。 |
| `git diff --check` | エラーなし。 |

検証専用コピーはscripts/check配下のignore対象tmp_ファイル。選択・カード検証では、HTML内の`import {preventBrowserZoom}`の前へ`initializeAppVersion`のimportと呼出し、`preventBrowserContextMenu`のimportとbodyへの登録を追加した。ダイスリスト検証では`diceListReviewFixture()`の返却HTML中のimportへpreventBrowserContextMenuを追加し、preventBrowserZoom登録直後にbodyへの登録を追加した。正式な検証入口の恒久修正は今回に含めず、新規スコープ外問題をVERIFY-02に記録した。

新規チェック自身の初期失敗は、リストがトグルに重なる状態でトグルを使って閉じたこと、標準dialogのuser-selectがtextになること、詳細をEscapeで閉じようとしたこと。前後の2件は既存UIの正式な閉じるボタンを使う検証へ修正し、dialogは今回のCSSで修正した。最終チェックは成功した。

画像は`tmp_game_context_menu/`に開発/本番×A/B×motionの8枚を保存した。自動検証とSafari実機の長押し・callout確認は区別する。

## オーナー検証

確認URL: `https://t-i-oak.github.io/MyPalette/preview/`。再読込後、タイトル下部のv0.55.0を確認する。2026-12-04にオーナーの依頼で公開済み。

| ID | 理由、操作、期待結果 | 判断 |
| --- | --- | --- |
| UI-BROWSER-01-V01 | PCの右クリック・選択/解除・ドラッグ・カード操作・スクロールは前述の自動検証で確認。「使い心地」を理由とした追加依頼は不要だったため撤回した。 | 自動検証済み。オーナーへの追加依頼なし |
| UI-BROWSER-01-V02 | Safari実機の長押しはChromium自動検証で代替できない。iPad/iPhoneで同じ各領域の画像・文字・ゲーム内UIを長押しし、calloutや意図しない選択が出ず、タップ・ドラッグ・内部スクロールが使えること。通常／動きを減らす設定も比較する。確認対象は公開previewのv0.55.0。 | 2026-12-05、オーナー「確認okです」により確認済み。機種・OS・Safari版の詳細は申告なし |
| UI-BROWSER-01-V03 | リンク操作と入力欄のコピー/貼付けは自動確認済み。公開URLでdata/cards.jsonを検証ブラウザー内だけ通信遮断し、実際の失敗案内文を選択してCtrl+Cでコピーし、クリップボード内容との一致を確認した。遮断解除後のゲーム開始も成功。 | 自動検証済み。オーナーへの追加依頼なし |

2026-12-05にV02のオーナー確認済みを記録した。必要なオーナー検証の未回答はない。終了草案の承認まではphase_handover.mdを更新せず、確認済み項目をバックログのオーナー検証欄へ追加しない。

## preview公開結果（2026-12-04）

- オーナーの「公開してください」に基づき、検証済み実装を途中コミット`76d353a098226149eae7eee6068a3940293abc99`として開発ブランチへpushし、既存deploy.ymlをworkflow_dispatchした。phase_handover.mdは更新していない。
- 公開前とpush直前の共通部はmaster、HEAD/remote masterとも`27c7b08495b62160160e72d1bfaf81979fd0b68e`。src/libの未コミット・未追跡変更なし。共通ワークフロー参照SHAと、Actionsで実際にcheckoutされた共通SHAも同じ値であることを実行ログから確認した。
- [Deploy to GitHub Pages](https://github.com/T-I-Oak/MyPalette/actions/runs/47275087747): success。対象ソースSHAは上記76d353a、ビルドbaseは`/MyPalette/preview/`、target-folderは`preview`。配置先はgh-pagesコミット`67be07acdae104c43c6529e527e6a68788f0e036`。
- [pages build and deployment](https://github.com/T-I-Oak/MyPalette/actions/runs/47275149124): 上記gh-pages SHAでsuccess。Pages設定はgh-pagesの/(root)。
- 配信反映中の初回ブラウザー確認では旧preview v0.52.4だった。Pagesジョブ成功後の再確認でv0.55.0を確認した。旧版のまま公開完了とはしていない。
- `node scripts/check/tmp_preview_smoke.cjs`: 公開URLそのものをEdge 158.0.4370.33、800×1200、Chromiumタッチ、動きを減らす設定で確認。タイトル版番号、ロゴ、cards/project_info/update_historyのJSON取得、失敗案内の実コピー、取得再試行、初日の手札4枚・ロール完了、実右クリックのキャンセル、ダイスリストのタップ開閉が成功。pageerrorと公開ルート内HTTPエラーなし。
- コピー比較の初回はWindowsのCRLFとDOMのLFの差で検証assertが失敗したため、検証側で改行形式を正規化した。実装の変更はしていない。
- 正式版のindex、そこから参照するJS/CSS 5点、cards/project_info/update_historyのJSON 3点、ロゴの計10ファイルを公開前後のSHA-256で比較し、すべて一致した。
- 公開済みゲームにdev.htmlは含めない仕様のため、公開URLで開発者画面のバージョン確認は適用外。Safari実機の長押し・callout確認（UI-BROWSER-01-V02）は2026-12-05にオーナー確認済み。ほかのPC操作・案内文コピーについてオーナーへの追加依頼は撤回した。
- 検証専用のAPI補助は`tmp_preview_api.py`、状態・正式版ハッシュは`tmp_preview_deployment.json`、公開確認画像は`tmp_game_context_menu/published-preview.png`。すべてignore対象。認証情報は表示・ファイル保存していない。