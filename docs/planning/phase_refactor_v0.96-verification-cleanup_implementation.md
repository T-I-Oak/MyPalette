# v0.96 検証コード整理 実装報告

## 対象と変更内容

- ブランチ: `refactor/v0.96-verification-cleanup`。
- バージョン: `0.96.0`。package.jsonとpackage-lock.jsonのルート2か所を更新。
- MP80-13〜MP80-16の計画を実装。ゲーム本体・要求仕様・共通部・MP90-01は変更していない。バックログの対象項目はレビュー承認まで保持する。
- 利用者向けUI・ゲーム動作の変更はない。検証ツールの利用者には、互換入口の廃止とブラウザーチャンネルの指定方法の統一が影響する。

## MP80-13: 検証スクリプト

削除前の入口はコメントと次表のrequireだけで、独自条件・引数処理・期待値を持たなかった。実体の通し検証・限界検証を残すため検証内容は失われない。

| 削除したscripts/check配下の入口 | 維持した実体 |
| --- | --- |
| checkAchievementMaterials.cjs、checkDeckMotion.cjs、checkDiscardMotion.cjs、checkRecycleMotion.cjs、checkStockDiscardMotion.cjs、checkStockMotion.cjs | checkCardScene.cjs |
| checkConsecutiveAchievements.cjs、checkStockArea.cjs | checkCardSceneLimits.cjs |

`checkGameConnection.cjs`の4番目をcheckCardSceneへ直接接続した。残る順序はcheckPaletteArea → checkAutomaticRolls → checkDiceSelection → checkCardScene → checkCardDiceSearch → checkIconCleanup。子プロセスへのURL・追加引数転送、継承stdio、非ゼロ終了とstatus=null時の終了コード1を維持した。

Chromiumの固定指定32か所（msedge 31、chrome 1）と異なる既定値1か所を、`process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge'`へ揃えた。既存のheadless有無・ignoreDefaultArgs等とWebKit分岐は維持。Playwrightを依存へ追加していない。

scripts/verification.mdの環境説明・集合入口説明を更新し、互換入口表と解消済み例外14件を削除した。関連する実装仕様のテスト参照も更新した。旧名が残るのはバックログと今回の計画・対応表という履歴説明であり、実行参照ではない。

追加検証で、既存のcheckPaletteArea・checkAutomaticRolls・checkDayStartが日末確認ダイアログを操作せず日次進行を期待していたことを検出した。確認ボタンを押す操作を補い、日次・権利数・物理状態・終了等の既存期待値は維持した。製品の確認動作は変更していない。

## MP80-14: 実装テスト対応表

旧・新ともtests/implementation配下。

| 旧名 | 新名 | 対象 |
| --- | --- | --- |
| devServer.test.js | scripts/cardSettingsPlugin.test.js | Vite保存APIと一時保存先、実サーバー結合 |
| verificationRunner.test.js | scripts/lib/verificationRunner.test.js | ログ・結果・失敗・中断・所有子プロセスの停止 |
| ui/settings.test.js | ui/createSettings.test.js | 設定画面、言語、同期・破棄、状態保持 |

## MP80-15: 要求テスト対応表

旧はtests/implementation配下、新はtests/spec配下。検証本文・期待値は維持し、相対importとリソースURLだけを変更した。画像ディレクトリURLの末尾スラッシュも維持する。

| 旧名 | 新名 | 要求との対応・単体テストとの境界 |
| --- | --- | --- |
| dice/readyMotion.test.js | visual_02_dice_ready_motion.test.js | 要求02のダイス準備演出。DiceGroupと姿勢・ロール抑止の接続 |
| dice/scaledField.test.js | visual_02_scaled_palette.test.js | 要求02のパレット空間。拡大・余白・再投入・状態保持を複数部品で確認 |
| game/achievementStaging.test.js | visual_02_achievement_staging.test.js | 要求02の達成演出。消費と効果の間の描画待機・操作拒否 |
| game/dayStart.test.js | rules_01_day_start.test.js | 要求01の日次開始・発注・信用減算と前日出目の破棄 |
| game/deckEvents.test.js | rules_01_deck_events.test.js | 要求01の初期配分・ドロー・枯渇再構成をセッションの実順序で確認 |
| game/journalEngine.test.js | information_03_journal_events.test.js | 要求03の状態整合・結果認識。実ゲームから日誌への記録順序・到達記録 |
| game/largePalette.test.js | rules_01_large_palette.test.js | 要求01の獲得・リロール。13/20/30個で物理確定から効果再開まで確認 |
| game/rollRequests.test.js | rules_01_roll_requests.test.js | 要求01のリロール・獲得。権利・選択・確定と後続効果の接続 |
| game/startRoll.test.js | rules_01_start_roll.test.js | 要求01の開始・予約効果。選択・開始ロール・後続停止の順序 |
| paintingImageSizes.test.js | visual_02_painting_image_sizes.test.js | 要求02の絵画表現。配信する作品画像全件の寸法整合 |

各モジュールの内部ロジックを扱う既存実装テストは残した。移動先は複数部品・実ゲーム進行・配信素材にまたがる結合条件を扱い、単体テストの代わりにはしていない。要求02・03のブラウザー上の見た目や要求全体の適合は、これらのNodeテストだけで確認したことにはしない。

## MP80-16: 翻訳テストの分割

旧tests/implementation/game/translations.test.jsを次の3ファイルへ分割した。

| 新ファイル（tests/implementation配下） | 保存した検証内容 |
| --- | --- |
| cardNames.test.js | カード45件、ID集合の一致、日英文字列、固定和名、言語別名、英語への日本語混入なし、保存JSONにnameを保持しない |
| game/gameMessages.test.js | 全ゲーム文言のja/en文字列、設定ラベル切替、日誌10句の日英句読点 |
| game/cardMessages.test.js | 全カードの全段階・着手／達成効果の日英説明、空文字・undefined・未解決プレースホルダー・英語への日本語混入なし |

言語を切り替える各テストが個別のMapによるlocalStorageを設置し、開始時と終了時に言語キャッシュをクリアする。終了時は元のlocalStorageプロパティ記述子を復元する。句読点検査は静的リソースだけを参照する。旧2テストを4テストに分け、すべての既存assertionを各責務へ移した。

## 検証環境と結果

- Windows、Node.js v25.6.1、npm 11.9.0。隣接GameWorksOAKと既存node_modulesを使用。
- 外部Playwright: `C:/Users/tioak/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright`。`MYPALETTE_PLAYWRIGHT_MODULE`へ指定。
- 既定Edgeは159.0.4402.55。検証ブラウザーは分離コンテキスト。専用開発URLは`http://127.0.0.1:5173/MyPalette/`。常用サーバーは停止・再起動していない。
- 制限環境ではEdge起動が拒否され、対象テストの子プロセス停止検証も待機したため中断し、制限外で再実行した。中断した実行を成功には数えない。
- 対象: 改名・移動13ファイルと翻訳3ファイルを`node --test <16ファイル>`で実行し、49件すべて成功。コマンド対象は上表の全新名。ログは`tmp_cleanup_target_tests.log`。
- 静的追加検証: `node tmp_validate_cleanup.cjs`。全checkスクリプトの`node --check`、移動・改名13件の本文比較、76か所のChromium起動引数を未指定／chrome指定で評価し成功。channel以外の起動オプションとWebKit起動式が元と一致。集合入口の順序・追加引数・失敗時中断を模擬spawnで確認。証跡は`tmp_cleanup_validation.json`。全76経路を実ブラウザーで走らせた結果ではない。
- 必須一括実行: `npm.cmd run verify`。2026-12-24T14:32:18Zの実行で全458テスト・本番ビルド・本番起動・本番入力制御が成功。専用本番URLは`http://127.0.0.1:62009/MyPalette/`、終了時停止成功。結果は`tmp_verification/2026-12-24T14-32-18-359Z-14564/result.json`。
- 最終差分の必須一括再実行: `npm.cmd run verify`。2026-12-24T14:39:51Z開始、全458テスト成功（失敗・省略0）、本番ビルド成功、本番起動検証成功、本番入力制御検証成功。各工程終了コード0、全体passed、cleanup passed。専用本番URLは`http://127.0.0.1:59673/MyPalette/`。停止とHTTP接続拒否を確認。結果・各工程ログは`tmp_verification/2026-12-24T14-39-51-873Z-22928/`。
- 追加検証: `node scripts/check/checkCardSceneLimits.cjs <専用開発URL>`成功。通常演出の初期配分・ドロー、45枚手札、再構成45/1/0枚、空ストック、同一カード達成・報酬再循環とイーゼル再利用、モバイルパネルを確認。削除した限界検証入口2件の実体を確認するため選定した。
- 追加検証: `node scripts/check/checkGameConnection.cjs <専用開発URL>`成功。集合入口の全6工程を既定Edgeで実行した。checkCardSceneの全45カード個体・所属・表示不変条件、配置・達成・出荷・ストック取得／交換・再構成・中断、素材検索、12回更新と4回終了でのアイコン監視216件の所有・再表示（stale/missingとも0）まで確認。削除入口の直接接続と既存の検証責務を確認するため選定。ログは`tmp_cleanup_game_connection.log`。
- チャンネル上書きの実ブラウザー確認: `MYPALETTE_BROWSER_CHANNEL=chrome`で`node scripts/check/checkDayStart.cjs <専用開発URL>`成功。実入口の日誌拡大1200/390幅、通常／動きを減らす設定×1200/390幅の4条件で日次・終了・再マウントを確認した。固定Edge指定からの変更が実起動へ反映されることを確認するため選定。ログは`tmp_cleanup_chrome_day_start.log`。
- 後片付け: 専用開発サーバー5173を停止し、HTTP接続拒否を確認。public/data・dev-dataにGit差分なし、共通部にもGit差分なし。常用サーバーには操作していない。
- 未確認事項: Safari実機・WebKit実起動、全checkスクリプト全条件の実ブラウザー再実行は行っていない。今回の変更は起動チャンネル選択と検証コードの整理であり、全経路の設定評価と上記代表経路・実体の実行を組み合わせて確認した。合成状態を使うカード・日次ケースの結果は、通常進行全体や実機の確認結果とは区別する。

### 検出した失敗と対応

- 初回必須実行`tmp_verification/2026-12-24T14-30-32-472Z-48816/`は457成功・1失敗。移動時の画像ディレクトリURL末尾スラッシュ欠落で親ディレクトリのPNGを参照した。末尾スラッシュを復元し、該当単独テストと上記全検証が成功した。
- 集合検証はcheckPaletteAreaの日末でリロール数`×1`と期待`×0`が不一致、次の実行はcheckAutomaticRollsの日次ゲートでタイムアウトした。Chrome指定のcheckDayStartも翌日演出待ちでタイムアウトした。いずれも既存の日末確認操作漏れで、上記の操作補完後は各該当工程が成功した。

## 受け入れ依頼

受け入れ判断前のオーナー依頼に基づき、[毎回実行テストと追加検証の現状整理](phase_refactor_v0.96-verification-cleanup_test_audit.md)とソース169本・ブラウザー検証78本の対応CSVを追加した。これは現状調査であり、追加のテスト修正・削除・実行周期の変更はしていない。

調査文書追加後の`npm.cmd run verify`も全458テスト・本番ビルド・本番起動・本番入力制御が成功し、専用プレビューの停止が成功した。結果は`tmp_verification/2026-12-24T15-02-38-376Z-49544/result.json`。

オーナーとの方針相談を受け、バックログに`MP96-01: ソースごとの保証を基準に検証を毎回実行へ集約する`を追加した。修正が必要な理由、ソースと保証条件に基づく毎回化・重複削除の判断、重い検証の実行時期管理、分割方針・完了条件案を自己完結する形で記載した。今回の対応は理由・方針案の記録までとし、実行体系の変更は別開発とする。既存バックログ項目は削除していない。

バックログ追記後の`npm.cmd run verify`は全458テスト・本番ビルド・本番起動・本番入力制御が成功（各終了コード0、全体passed、cleanup passed）。結果は`tmp_verification/2026-12-24T15-41-34-846Z-38324/result.json`。専用プレビュー`http://127.0.0.1:61437/MyPalette/`は停止した。

- ID: `ACCEPT-MP96-01`。
- 対象ブランチ: `refactor/v0.96-verification-cleanup`。
- 確認バージョン: `0.96.0`。
- 対象: MP80-13〜MP80-16の整理全体、検証で検出した日末確認操作の補完、追加の現状調査とバックログMP96-01への改善案記録。
- 提示資料: 本報告の削除先・移動先・翻訳責務対応表、検証結果、Git差分。利用者向け画面変更はない。
- オーナー判断: 最新の作業全体（実装・検証・現状調査・MP96-01への記録）について受け入れを依頼し、オーナーの`ok`により受け入れ済み。未対応のフィードバック・受け入れ条件はない。実行体系の本格変更はMP96-01として別開発に残す。
- 実装フェーズ終了の引継ぎ草案は、この受け入れとは別に承認を求める。引継ぎ書は草案承認まで更新しない。
