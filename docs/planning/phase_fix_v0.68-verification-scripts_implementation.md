# 検証スクリプト修正の実装報告

## 対象と結果

- 対象は計画書のVERIFY-01〜03。バージョンは`package.json`と`package-lock.json`のルート設定を`0.68.0`へ更新した。
- 製品ソース・表示・共通ライブラリ・保存済みカード設定・評価データは変更していない。
- 実施日: 2026-12-10（日本時間）。ブランチ: `fix/v0.68-verification-scripts`。

## 変更内容と根拠

### VERIFY-01

`checkBrowserInteraction.cjs`は`MYPALETTE_VERIFY_DIST=1`で開発者入口への遷移だけを除外する。ゲーム本体の既存検査は両モードで維持し、成功ログで開発ゲーム＋開発者入口と本番ゲームのみを明示する。本番ビルドの入口設定は変更せず、`dev.html`は追加していない。

### VERIFY-02

`checkDiceSelection.cjs`と`checkCardInteraction.cjs`の独自HTMLに`initializeAppVersion()`と`preventBrowserContextMenu(document.body)`を追加した。既存のズーム抑止と合わせ、`src/main.js`のゲーム生成前の初期化契約へ揃えた。`src/version.js`経由でパッケージの版を設定し、タイムアウト・例外判定・操作検査は緩めていない。

### VERIFY-03

`checkAcceptanceInformation.cjs`の静止した非公開面は`visibility: hidden`で判定する。`src/game/card.css`では静止面の遮蔽をvisibility、`.state-flipping`の表裏遮蔽をbackface-visibilityで定めているため。裏向き・親のinert・表面のaria-hiddenの既存判定は維持した。

同じ検査関数で、デッキの1枚について表面露出・裏向き解除・inert解除・aria-hidden解除をそれぞれ検出することを確認し、各変更はfinallyで復元する。保存ファイルは変更しない。反転中の表裏遮蔽を直接検査する既存処理は当該スクリプトに存在しなかったため、カード複製へ正式な`applyCardFacePose()`を45度・135度で適用し、反転状態・表裏判定・両面のvisibilityとbackface-visibilityを検査する。複製はfinallyで削除する。これは姿勢/CSS契約を固定状態で観測する検査で、実時間の演出全体・実機描画の検証ではない。

実行経路・初期化・判定契約は`docs/02.verification_workflow.md`へ記載した。

## 検証環境

- Playwright: `MYPALETTE_PLAYWRIGHT_MODULE=C:/Users/tioak/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright`。
- Edge/Chromium `158.0.4370.61`、headless。開発URLは`http://127.0.0.1:3027/MyPalette/`（以下`<URL>`）。
- 専用サーバーは`npm.cmd run dev -- --port 3027 --strictPort`で起動。3010番は使用中だったため変更せず3027番を使用した。常用サーバーは再起動していない。
- 終了草案前に専用サーバーを停止し、`Get-NetTCPConnection -State Listen -LocalPort 3027`で待受がないことを確認した。
- 本番成果物の検証はビルド後、検証プロセスだけに`MYPALETTE_VERIFY_DIST=1`を設定し、既存`installBuiltAssetRoutes`でブラウザー内置換を使用した。
- `checkProductionStartup.cjs`はゲーム本体に引数のURLとdist置換を使用するが、末尾の開発者入口検査は既存実装の固定URL`http://127.0.0.1:3000/MyPalette/`を使用する。その検査も成功した。3027番の成果物に開発入口を含めたという意味ではない。

## 変更前の再現と失敗調査

変更前のスクリプトはHEADから`scripts/check/tmp_before*.cjs`へ複製して実行し、実行後に複製を削除した（相対requireを維持）。

| 対象 | コマンド・条件 | 再現結果 |
| --- | --- | --- |
| VERIFY-01 | 本番モードで変更前`checkBrowserInteraction.cjs <URL>` | ゲーム検証後に`dist/dev.html`のENOENT。`tmp_before_dist.log` |
| VERIFY-02 ダイス | `node scripts/check/tmp_beforeDiceSelection.cjs <URL>` | バージョン未初期化で起動が完了せずday-start待機60秒で失敗。`tmp_before_dice.log` |
| VERIFY-02 カード | `node scripts/check/tmp_beforeCardInteraction.cjs <URL>` | `getMajorVersion`でundefinedのsplit例外。ストック待機も失敗。`tmp_before_card.log` |
| VERIFY-03 | `node scripts/check/tmp_beforeAcceptanceInformation.cjs <URL>` | 非公開カード一覧が空配列と一致せず失敗。静止面のbackface値が旧判定と不一致。`tmp_before_information.log` |

初回はサンドボックス内でEdgeが起動直後に終了した。権限を揃えたブラウザーからサンドボックス側サーバーへのモジュール取得もタイムアウトしたため、専用3027番サーバーを停止し、ブラウザーと同じ実行環境で再起動して再現・修正後検証を実施した。製品や待機期限の変更は行っていない。

全テストの初回実行は実サーバーテストの`127.0.0.1:5173`への接続がEACCESとなり390成功・1失敗。ローカル通信が許可される環境で同じ`npm.cmd test`を再実行し、391成功・0失敗を確認した。テストや製品コードは変更していない。

## 修正後のコマンドと結果

以下はすべて終了コード0。対象検証ではページ例外がないことを既存検査で確認した。

| コマンド | 結果・証跡 |
| --- | --- |
| `node scripts/check/checkBrowserInteraction.cjs <URL>`（開発モード） | PASS、development game and developer scope。`tmp_after_browser_dev.log` |
| `node scripts/check/checkBrowserInteraction.cjs <URL>`（本番モード） | PASS、dist game only (developer scope excluded)。`tmp_after_browser_dist.log` |
| `node scripts/check/checkDiceSelection.cjs <URL>` | PASS、アイコン/本体タップ・達成消費・ドラッグ抑止・長押し・リサイズ。`tmp_after_dice.log` |
| `node scripts/check/checkCardInteraction.cjs <URL>` | PASS、詳細・フォーカス・背景復元・着手・返却・取得・交換・注文。`tmp_after_card.log` |
| `node scripts/check/checkAcceptanceInformation.cjs <URL>` | PASS、公開情報チェック全体、非公開状態の異常4種検出、反転中の両面遮蔽。`tmp_after_information.log`、`tmp_acceptance_evidence/information-capture.json`・画像 |
| `node scripts/check/checkProductionStartup.cjs <URL>`（本番モード） | PASS、4回の起動、設定待機/失敗再試行、A/Bでの日付進行・終了・再開始、既存開発者入口。`tmp_after_startup.log`、`tmp_production_startup.json` |
| `npm.cmd test` | 391成功、0失敗。`tmp_test.log` |
| `npm.cmd run build` | 成功、163モジュール。`tmp_build.log`。distにdev.htmlなし |

## オーナー検証と制約

利用者向け挙動・表示を変更しない検証スクリプトの修正のため、新しいUXオーナー検証項目は設けない。Chromium自動検証の結果であり、Safari実機のズーム・描画確認は未実施。検査の姿勢固定は実時間のアニメーション撮影とは区別する。

バックログ項目は削除していない。マージ・push・公開は行わない。引継ぎ書は終了草案の承認後に更新する。

最終確認では`git diff --check`成功。保存済みカード設定と評価データはGit差分なし。作業ツリーのCRLFとHEADのLFを揃えた内容比較でも一致した。
