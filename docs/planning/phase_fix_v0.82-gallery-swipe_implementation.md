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
