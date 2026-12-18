# v0.82.0 ギャラリーのスワイプ修正とスクロールバー共通化 実装報告

ブランチは `fix/v0.82-gallery-swipe`。対象は計画書の MP80-02 と MP80-06。

## 実装結果

- MP80-02。Chrome のタッチエミュレーションで、絵画の画像からスワイプを開始すると横位置が 20 px で止まった。画像の暗黙キャプチャから一覧へ捕捉を移した際、画像からバブリングした `lostpointercapture` で一覧のドラッグを終了していた。`galleryScroll.js` は開始したポインターの ID を追跡し、一覧自身がキャプチャを失ったときに操作を終了する。しきい値を越えるまで絵画のタップを維持し、スワイプが成立したときはクリックを抑止する。
- MP80-06。`createScrollBar` でギャラリーの横バーと日誌・記録画面・ダイス一覧の縦バーの寸法計算、位置同期、つまみ・トラック操作を共用した。操作終了・キャンセル・リサイズ・破棄でドラッグ状態を解除する。既存のアクセシブル名を保持した。
- ギャラリーと日誌は `ScrollArrow`、`texture-scroll-track`、`texture-scroll-thumb` を共用する。溝・つまみの角丸と方向別のグリップを共通 CSS で定義した。つまみの枠線を幅・種類・色に分け、質感が画面用 CSS の読み込み順に依存しないようにした。
- `checkGallery.cjs` は画像上からのタッチ移動ごとにイベントと横位置を確認する。通常・動きを減らす設定とも、修正後は `20, 40, 60, 80, 100, 120` px と追従した。Chromium のスワイプ直後のタップ抑止が終わってから、単独タップで拡大することを確認する。展示サイズ保存失敗の分岐は、共通 DataManager の再試行から分離してギャラリー側の保存関数に失敗を注入して確認する。

## 検証

Windows、Node.js v25.6.1、Chrome 159.0.8154.60。追加検証は専用 Vite 開発 URL `http://127.0.0.1:5397/MyPalette/` と分離ブラウザーコンテキストを使用した。ダイス一覧は `tmp_dice_list_review.html?review=scroll`、作業日誌の合成確認は `tmp_result_journal_review.html` を使用し、日誌の単独再実行にはポート 5399 を使った。

| コマンド | 結果 |
| --- | --- |
| `node scripts/check/checkGallery.cjs <開発URL>` | 成功。タッチの追従・単独タップ、マウスドラッグ、横バーのつまみ・トラック・左右矢印、48 の展示条件を確認。証跡は `tmp_gallery/report.json`。 |
| `node scripts/check/checkResultJournal.cjs <開発URL>` | 成功。正式進行での日誌表示、詳細復帰とスクロール位置保持、リサイズを確認。 |
| `node scripts/check/checkResultJournalReview.cjs <開発URL>` | 成功。合成 6 条件で日誌のタッチ、つまみ、上下矢印、トラックの操作を確認。 |
| `node scripts/check/checkPersonalRecords.cjs <開発URL>` | 成功。ランキング表示 144 条件と、縦スクロールのホイール・タッチ・トラック、ギャラリーへの遷移と記録を確認。 |
| `node scripts/check/checkRecordsSafeArea.cjs <開発URL>` | 成功。模擬セーフエリア 72 条件で操作部品の収まり・縦スクロール・帰還を確認。 |
| `node scripts/check/checkDiceListScrollbar.cjs <確認ページURL>` | 成功。PC・モバイル相当の 2 条件でつまみ、トラック、ホイール、タッチ、拡縮、空状態を確認。 |
| `npm.cmd test` | 444 件中 441 件成功、3 件失敗。下記参照。 |
| `npm.cmd run verify` | 前提確認とランナーの後片付けは成功。全テストの既存失敗で終了し、後続工程は一括実行内では未実施。結果は `tmp_verification/2026-12-17T09-14-08-239Z-10312/result.json`。 |
| `npm.cmd run build` | 成功。既定 base `/MyPalette/` の本番ビルド。 |
| `node scripts/check/checkProductionStartup.cjs <検証URL>`、`node scripts/check/checkBrowserInteraction.cjs <検証URL>` | 成功。単独実行で `MYPALETTE_VERIFY_DIST=1` を指定し、ブラウザー内ルーティングで最終ビルドを配信。ブラウザー内の URL は `http://127.0.0.1:5398/MyPalette/`、ログは `tmp_scroll_production/`。 |

全テストの失敗はカード整列の設定保存、ギャラリー記録の初期化、設定画面の言語・整列保存。いずれも保存失敗の同期例外を前提とする。共通 GameWorksOAK の `DataManager`（`f204e24`）は保存失敗時に再試行を行うため、例外が呼び出し側へ伝わらず、期待値と食い違う。計画終了コミット `129faa4` のソースと同じ共通ライブラリを使った再実行でも、同じ 3 件の失敗を再現した。共通保存処理と各画面の保存失敗の扱いは今回のスクロール修正の対象範囲外。ログは `tmp_scroll_final_tests.log` と `tmp_scroll_baseline/settings.log`。

再現・追加検証で使った開発ポート 5173、5174、5397、5399 は、終了後に接続できないことを確認した。ブラウザー保存は分離コンテキストで行い、ゲームの保存済み設定ファイルに差分がないことを確認した。

## オーナー検証

- MP82-UX-01。v0.82.0 のギャラリーで、絵画の上から指で横に動かしたときの展示の追従と、タップで開く操作の切り替えを確認する。指を離すまで展示が移動し、スワイプで拡大が開かず、単独タップで選んだ絵画が拡大するのが期待結果。PC のマウスでは絵画を押したまま左右にドラッグして移動し、クリックで拡大する。
- 判断は「受け入れ」。2026-12-17 にチャットで提示した項目へのオーナーの `ok` を受け入れとして記録した。オーナーによる実機操作の有無は未確認。自動検証のタッチ操作は Chrome のエミュレーションで確認した。

## v0.82.1 レビュー指摘への対応

ブランチは `fix/v0.82-gallery-swipe`。レビューの未解決指摘2件に対応し、パッケージとロックファイルを v0.82.1 に更新した。

1. ギャラリーの一覧の `pointerdown`、共通スクロールバーの `pointerdown`・`pointermove` に `passive: false` を明記した。マウス押下、バーの押下・移動での既定動作抑止を明示するため。
2. ギャラリーと日誌で `compact` を指定し、`ScrollBarCompact` が溝・つまみの角丸を決める。矢印の紙色と透明な背景は `texture-scroll-arrow` で指定する。記録画面・ダイス一覧は既定の角丸と緑の質感を使用する。形状の角丸と矢印の配色をブラウザーの計算済みスタイルから検証するよう既存の検証を拡張した。

### v0.82.1 の検証

追加検証は Windows、Node.js v25.6.1、Chrome 159.0.8154.60 で実施した。専用開発 URL は `http://127.0.0.1:5407/MyPalette/` と `http://127.0.0.1:5408/MyPalette/`。

| コマンド | 結果 |
| --- | --- |
| `node scripts/check/checkGallery.cjs <開発URL>` | 成功。タッチ移動6回への追従、単独タップ、マウスドラッグ、つまみ・トラック・左右矢印を確認。展示48条件と角丸・矢印の配色を検証。 |
| `node scripts/check/checkResultJournal.cjs <開発URL>` | 成功。正式進行での日誌表示、リサイズ、詳細からの復帰時のスクロール位置保持を検証。 |
| `node scripts/check/checkResultJournalReview.cjs <開発URL>` | 成功。日誌の合成6条件でタッチ、つまみ、上下矢印、トラック、角丸・矢印の配色を検証。 |
| `node scripts/check/checkPersonalRecords.cjs <開発URL>` | 成功。ランキング144条件と既定の角丸、緑の質感、ホイール・タッチ・トラックを確認。 |
| `node scripts/check/checkRecordsSafeArea.cjs <開発URL>` | 成功。模擬セーフエリア72条件でスクロールバーと操作部品の収まり、スクロール、帰還を確認。 |
| `node scripts/check/checkDiceListScrollbar.cjs <確認ページURL>` | 成功。PC・モバイル相当の2条件で既定の角丸、ドラッグ、トラック、ホイール、タッチ、拡縮と空状態を検証。 |

- `npm.cmd run verify` は全テスト444件中441件成功、保存関連3件失敗で終了した。後続工程は一括実行内で未実施。結果と全テストログは `tmp_verification/2026-12-17T23-57-39-524Z-34352/`。
- 3件は変更前の `1200922` と同じ共通ライブラリ（`5c068d6`）で保存関連の対象テストを再実行して再現した。カード整列設定、ギャラリー記録の初期化、設定画面の言語・整列保存に関する前回と同じ失敗で、保存失敗時に共通 `DataManager` が再試行するため、同期例外を前提としたテストの期待値と食い違う。今回のポインターリスナーと CSS の修正範囲外。再現ログは `tmp_review821_baseline/settings.log`。
- `npm.cmd run build` は成功。Vite の既定 base は `/MyPalette/`。
- `checkProductionStartup.cjs` と `checkBrowserInteraction.cjs` の個別実行は成功。`MYPALETTE_VERIFY_DIST=1` で本番成果物を Chrome 内で配信した。証跡は `tmp_review821_production/`。Safari の実機は未検証。
- 専用開発サーバーの終了を確認した。保存操作は分離ブラウザーコンテキスト内で実施し、ゲームの保存済み設定ファイルに差分がないことを確認した。

### v0.82.1 の受け入れ

- 依頼 ID は MP82-AC-01。対象は `fix/v0.82-gallery-swipe` の v0.82.1。レビュー指摘2件に対応し、ギャラリーのタッチ・マウス操作、バーの操作と外観を再検証した。タッチの確認には Chrome のエミュレーションを使用した。
- 判断は「受け入れ」。2026-12-18 にブランチで行った作業全体の受け入れ依頼 MP82-AC-01 に対し、オーナーがチャットで `ok` と回答した。
