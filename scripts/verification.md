# 検証ツールの利用方法

実施順序と合否判断は[作業フロー](../docs/02.verification_workflow.md)、期待結果は各仕様の検証節を参照する。この文書は実行方法を扱う。必須検証の入口は`scripts/verify.cjs`で、工程の実行と結果の記録は`scripts/lib/verificationRunner.cjs`が担う。

## 実行環境

Node.js 22.12以上、npm 10以上、復元済み依存と隣接する`../GameWorksOAK/src/lib/`が必要。Playwrightは必須依存へ追加しない。利用可能な既存のPlaywright（playwright-coreも可）のモジュール名または絶対パスを指定する。

```powershell
$env:MYPALETTE_PLAYWRIGHT_MODULE = 'C:/path/to/playwright'
$env:MYPALETTE_BROWSER_CHANNEL = 'msedge'
npm.cmd run verify
```

未指定時は`playwright`と`msedge`。モジュールやブラウザーがなければ前提不足として非ゼロ終了する。環境を整えて再実行し、成功扱いで省略しない。追加検証にはブラウザーチャンネルを固定した既存スクリプトもあり、対象のlaunch設定を確認する。

## 必須の一括実行

`npm.cmd run verify`は全テスト→既定baseの本番ビルド→本番起動検証（`scripts/check/checkProductionStartup.cjs`）→本番入力制御検証（`scripts/check/checkBrowserInteraction.cjs`）を実行する。子プロセスの`DEPLOY_BASE_PATH`は`/MyPalette/`に固定する。Vite previewを127.0.0.1の空きポートへ専用起動し、HTTP応答を待って実URLを渡す。常用サーバーを再利用・再起動しない。

結果は`tmp_verification/<UTC日時>-<PID>/result.json`、各工程の標準出力・標準エラーは工程名の`.log`。版、Node、OS、Playwright、ブラウザーチャンネル・版、base、モード、実URL、工程別終了コード・成功／失敗／未実施、後片付け結果を記録する。起動検証の画像は同フォルダー、詳細JSONは`tmp_production_startup*.json`。

各コマンド工程の制限は10分。Ctrl+C（SIGINT）・SIGTERMや時間切れでは所有する子プロセスツリーを停止し、専用サーバーを閉じて結果を保存する。Windowsは所有子PIDに`taskkill /T /F`、それ以外は所有プロセスグループを使用。正常終了0、失敗1、中断130。OSの強制終了・電源断時の後片付けや最終保存は保証しない。

## 個別の実行

リポジトリ直下で実行する。`<開発URL>`には専用開発サーバーが表示するゲームルートを末尾スラッシュ付きで渡す。固定ポートの既定値を当てにしない。

```powershell
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 0
node scripts/check/checkBrowserInteraction.cjs <開発URL>
```

使用後は起動した端末のCtrl+Cで停止する。保存APIを検証する場合はリクエスト捕捉か一時ファイルを使用し、保存済みデータを書き換えない。

ビルド後に`MYPALETTE_VERIFY_DIST=1`で本番成果物を検査できるのは`checkProductionStartup`、`checkBrowserInteraction`、`checkGameContextMenu`、`checkResultShareBuild`（以下拡張子.cjs省略）。`installBuiltAssetRoutes`が検証ブラウザー内でdistを配信する。起動・入力検証はこのモードでdev.htmlへ遷移しない。必須工程は一括実行で実施し、個別実行は追加検証と切り分けに使う。開発検証ではこの変数を解除する。

別baseは`DEPLOY_BASE_PATH=/MyPalette/preview/`でビルドし、同baseのURLと`MYPALETTE_VERIFY_DIST=1`で`checkResultShareBuild`を実行する。終了後は変数を解除して既定baseで再ビルドする。公開は行わない。`checkFixedCardNames`は開発URLから開発・distを両方検査する独自手順を持つ。

## 追加検証の選定

各コマンドは`node scripts/check/<名前>.cjs <開発URL>`。全件を毎回実行する一覧ではない。条件と期待結果はリンク先を確認する。

| 変更対象 | 検証スクリプト | 正本 |
| --- | --- | --- |
| 起動・日次・公開情報 | checkGameConnection.cjs、checkDayStart.cjs、checkAutomaticRolls.cjs、checkAcceptanceInformation.cjs、checkTitleMenu.cjs、checkEndDayConfirmation.cjs | [ゲーム](../docs/spec/09.playable_game.md#検証) |
| 配置・倍率・入力 | checkScreenLayout.cjs、checkFixedAreaScale.cjs、checkLayoutLayers.cjs、checkBrowserInteraction.cjs、checkGameContextMenu.cjs、checkPlayAreaOffset.cjs | [画面](../docs/spec/14.screen_layout.md)、[プレイ](../docs/spec/15.play_area.md) |
| カード個体・演出・ボード | checkCardScene.cjs、checkCardSceneLimits.cjs、checkCardSceneReduced.cjs、checkBoardBehavior.cjs、checkBoardMotion.cjs、checkBoardLock.cjs、checkHandActionFollow.cjs | [カード](../docs/spec/18.card_scene.md#検証) |
| 詳細・操作・手札 | checkCardInteraction.cjs、checkCardDetail.cjs、checkCardReadability.cjs、checkHandArea.cjs、checkHandStep.cjs、checkHandStepNotice.cjs | [カード](../docs/spec/18.card_scene.md)、[ゲーム](../docs/spec/09.playable_game.md) |
| ストック・捨て札 | checkStockAcquisition.cjs、checkStockEdgeCases.cjs、checkDiscardArea.cjs、checkCardScene.cjs、checkCardSceneLimits.cjs | [カード](../docs/spec/18.card_scene.md)、[捨て札](../docs/spec/17.discard_area.md) |
| ダイス・パレット | checkDiceSelection.cjs、checkDiceDrag.cjs、checkDiceHitTesting.cjs、checkDiceResultAnimation.cjs、checkLargePalette.cjs、checkPaletteArea.cjs、checkDiceAcquisition.cjs、checkDiceAcquisitionBatch.cjs、checkDiceEffectSelection.cjs、checkUseDice.cjs | [ダイス](../docs/spec/10.dice_component.md)、[操作](../docs/spec/19.palette_operation.md) |
| リスト・検索 | checkDiceList.cjs、checkDiceListResize.cjs、checkDiceListScrollbar.cjs、checkCardDiceSearch.cjs | [操作](../docs/spec/19.palette_operation.md) |
| 通知・アイコン | checkEffectCommonUi.cjs、checkEffectGameConnection.cjs、checkEffectToastsReview.cjs、checkSpecialNoticesReview.cjs、checkIconPressDescription.cjs、checkIconDescriptions.cjs、checkAttention.cjs | [通知](../docs/spec/16.effect_common_ui.md)、[アイコン](../docs/spec/12.shared_icons.md) |
| 達成描画・絵画 | checkCanvasSupportMotion.cjs、checkCardSceneLimits.cjs、checkPaintingSizes.cjs、checkPaintingSizeReview.cjs、checkPaintingArtwork.cjs、checkPaintingCompletion.cjs、checkPaintingCache.cjs | [プレイ](../docs/spec/15.play_area.md)、[画像](../docs/spec/23.painting_images.md) |
| 画像取得・先読み | checkPaintingImages.cjs、checkPaintingPreload.cjs | [画像](../docs/spec/23.painting_images.md#検証) |
| 日誌・共有 | checkResultJournal.cjs、checkResultJournalReview.cjs、checkResultPreparation.cjs、checkJournalHistory.cjs、checkResultShare.cjs、checkResultShareViewport.cjs、checkResultShareBuild.cjs | [日誌](../docs/spec/22.result_journal.md#検証) |
| 設定・記録 | checkSettingsI18n.cjs、checkRecordResetAlignment.cjs、checkFixedCardNames.cjs、checkPersonalRecords.cjs、checkRecordsSafeArea.cjs、checkGallery.cjs、checkGalleryZoomSafeArea.cjs | [設定](../docs/spec/21.settings_i18n.md)、[ランキング](../docs/spec/25.personal_ranking.md)、[ギャラリー](../docs/spec/24.gallery.md) |
| エディター・素材 | checkUseDiceEditor.cjs、checkIconCleanup.cjs | [編集](../docs/spec/08.card_editor.md)、[アイコン](../docs/spec/12.shared_icons.md) |

`checkBoardMotionReview.cjs`と`checkStockReview.cjs`には生成したHTMLの完全URLを渡す。互換入口は下表のとおり実体の検証を実行するため、選定では実体のスクリプトを選ぶ。`checkGameConnection.cjs`はcheckPaletteArea.cjs・checkAutomaticRolls.cjs・checkDiceSelection.cjs・checkAchievementMaterials.cjs（互換入口。実体はcheckCardScene.cjs）・checkCardDiceSearch.cjs・checkIconCleanup.cjsを順次実行する集合入口。個別実行との重複を避ける。Review付き・日誌／共有の配置検証は次節の生成を先に行う。独自HTMLをブラウザー内に作る検証には本番モードを設定しない。

| 互換入口 | 実行される検証 |
| --- | --- |
| checkAchievementMaterials.cjs、checkDeckMotion.cjs、checkDiscardMotion.cjs、checkRecycleMotion.cjs、checkStockDiscardMotion.cjs、checkStockMotion.cjs | checkCardScene.cjs |
| checkConsecutiveAchievements.cjs、checkStockArea.cjs | checkCardSceneLimits.cjs |

互換入口の実行結果は、実体であるカード個体の通し検証／限界検証の結果として記録する。

## 確認ページの生成と操作

`node scripts/review/<生成器>.cjs`で生成し、専用開発URLからHTMLを開く。すべて追跡・本番ビルド対象外。版を確認し、合成状態と正式進行を区別する。

| 生成器 | HTML | 操作 |
| --- | --- | --- |
| createPaintingImagesReview.cjs | tmp_painting_images_review.html | ロール後、画像条件を選択。A01 Step2準備→着手→赤い筆→達成。「日誌を表示」は合成。画像条件変更は再読込 |
| createResultJournalReview.cjs | tmp_result_journal_review.html | 開始→ロール→日誌の検証→枚数→検証用の日誌を表示。画像失敗条件も選べる |
| createJournalHistoryReview.cjs | tmp_journal_history_review.html | 開始→ロール→日誌履歴の検証→日誌を表示 |
| createResultShareReview.cjs | tmp_result_share_review.html | 開始→ロール→日誌検証→枚数・共有条件→日誌→シェア。別条件は最初から確認。通常端末機能の条件は実コピー・共有を行う |
| createAttentionReview.cjs | tmp_attention_review.html | ケース準備→先頭手札着手→案内操作。OSの動作設定を変更して再読込 |
| createHandStepReview.cjs | tmp_hand_step_review.html | 変更先・時点・ケース準備→着手。達成時はD1選択→達成。通常／詳細の適用 |
| createIconPressReview.cjs | tmp_icon_press_review.html | ロール後、特殊面アイコンをホバー・押下・解除。所持リストの面・状態変更／30個も比較 |
| createCardInteractionReview.cjs | tmp_card_interaction_review.html | 取得・交換・達成を選び詳細から操作。発注の準備→仕事終了 |
| createBoardMotionReview.cjs | tmp_board_motion_review.html | 初日の開閉を選択、公開切替・再構成＋ドローを開閉・A/Bで比較 |
| createBoardLockReview.cjs | dev_board_lock_review.html | 達成後の詳細・ボード操作 |
| createHandActionReview.cjs | tmp_hand_action_review.html | 初日と着手時2枚ドローを観察。演出中もA/B・寸法変更 |
| createDiceHitTestingReview.cjs | tmp_dice_hit_testing_review.html | 近接ダイスを選択・ドラッグ。拡大・倍率・寸法変更 |
| createPaletteExpansionReview.cjs | tmp_palette_expansion_review.html | 20個で開始して再投入。A/B切替・動きを減らす設定で再開始 |
| createDiceListReview.cjs | tmp_dice_list_review.html | リスト→30個／面・状態変更／0個。`?review=scroll`でスクロール確認 |
| createEffectToastsReview.cjs | tmp_effect_toasts_review.html | ロール後ケース準備→着手。連続6件は準備で再生。別ケースは最初から |
| createSpecialNoticesReview.cjs | tmp_special_notices_review.html | ケース・経路で期待と静止表示を比較。実際のトーストを再生 |
| createDiceAcquisitionReview.cjs | tmp_dice_acquisition_review.html | ケース準備→着手。達成時は筆→達成。別条件は再読込 |
| createDiceEffectSelectionReview.cjs | tmp_dice_effect_selection_review.html | 時点・効果・ケース→着手／達成→リストまたはパレットで選択→確定 |
| createPaintingSizeReview.cjs | tmp_painting_size_review.html | 作品・遷移→描き換え。カードへ戻すで復帰 |
| createStockReview.cjs | tmp_stock_review.html | ストック配置。取得進行はcheckStockAcquisitionを併用 |
| createGalleryZoomSafeAreaReview.cjs | tmp_gallery_zoom_safe_area_review.html | checkGalleryZoomSafeArea成功後に生成。入口・完成／未完成・9サイズを選び、赤い外周除外領域と緑の有効領域境界を検証画像へ重ねて確認。境界表示は切替可。画像内の操作は不可 |
| createUseDiceReview.cjs | tmp_use_dice_review.html | 使用済み化選択。正式接続はcheckUseDiceを併用 |

## ダイス結果Canvasの変更前後比較

`node scripts/check/checkDiceCanvasReadback.cjs <開発URL> <tmp_基準JSON> --capture`で変更前の全28種の画像・寸法・全画素のクリック判定を保存する。
変更後は同じブラウザー版・素材・URL条件で`--capture`を外して実行する。初回コンテキスト属性、生成画像のアルファとの判定一致、透明領域、キャッシュ再利用と破棄後の再生成、共有描画の既定設定、コンソール警告を確認する。
比較はPNGを復号した全画素と判定マスクの厳密一致とし、バックエンド由来でも差があれば非ゼロ終了する。差を自動許容しない。`tmp_dice_canvas_readback/`の`pixel-differences.json`、`comparison.json`、`current.json`、`console.json`を調べ、範囲・原因・対応判断を実装報告に残す。
比較器の回帰検証は`node scripts/check/checkDiceCanvasReadbackRegression.cjs <開発URL>`。同一画像・判定での成功と、画像を変えず判定ビットだけを反転／マスクを短縮／延長した各ケースでの非ゼロ終了・成功結果非生成を実ブラウザーで確認する。各ケースは専用の一時ディレクトリで実行し、証跡を`tmp_dice_canvas_regression-*/`へ保存する。

## 個別オプションと出力

証跡は各スクリプト内の`tmp_`名（主にフォルダー、一部はルートの画像・JSON）。一括実行は工程ログと結果を専用フォルダーへ集約する。自動検証は外部投稿を行わない。`checkResultShare`は検証用ブラウザーの実クリップボードへコピー・貼り付けするため、必要な内容を退避してから実行する。模擬コピーとは分ける。

| 環境変数 | 指定 |
| --- | --- |
| MYPALETTE_VERIFY_DIST | 対応検証だけ`1`。開発検証では解除 |
| MYPALETTE_ACCEPTANCE_EVIDENCE | 対応する起動・公開情報・支持面・キャッシュの証跡先 |
| MYPALETTE_STOCK_MOTION | 対応するストック・ボード・操作で`1`は通常演出、未設定は動きを減らす設定 |
| MYPALETTE_STEP_MOTION | checkHandStepで`reduce`または`no-preference`を単独選択 |
| MYPALETTE_IMAGE_MODES | PaintingImagesで`normal,partial,all,timeout,decode`から選択 |
| MYPALETTE_EFFECT_MOTION | DiceEffectSelectionで`reduce`または`no-preference` |
| MYPALETTE_ARTWORK_FAILURE | PaintingArtworkで`all`は全画像失敗、それ以外の設定値は完成画像失敗 |
| MYPALETTE_CARD_CASE | checkCardReadabilityで例`800x1200-no-preference` |
| MYPALETTE_SCENE_LAYOUT_STRESS | checkCardSceneで`1`は演出中の寸法・開閉変更 |
| MYPALETTE_SCENE_ALIGNMENT_STRESS | checkCardSceneで`1`は演出中の整列変更 |
| MYPALETTE_BROWSER_ENGINE | PaintingArtwork・PaintingCacheで`webkit`を選択可。Safari実機とは別 |
| MYPALETTE_ARTWORK_IDS | 対応検証で例`A01,B08,C15`に絞る。全件実行と区別 |
| MYPALETTE_HANDOFF_EVIDENCE | PaintingCompletionで`1`は完成直後・HTML切替後の画像 |
| MYPALETTE_CACHE_BASELINE | PaintingCacheで`1`は旧ソースの失敗再現。通常合格確認に混ぜない |
| MYPALETTE_ICONS_ONLY | checkUseDiceで設定すると動作設定2種とモード3種の検証を省略し、アイコン確認だけに絞る。全件実行と区別する |
| MYPALETTE_ACQUISITION_MOTION | checkDiceAcquisitionで`reduce`または`no-preference`を単独選択。全件実行と区別する |
| MYPALETTE_SETTINGS_MOTION | checkSettingsI18nで`reduce`または`no-preference`を単独選択。全件実行と区別する |
| MYPALETTE_IPAD_EMULATION | checkPaintingCompletionで`1`はiPad Pro 11エミュレーション |
| MYPALETTE_UI_SCREENSHOT | checkEffectCommonUi（1200px幅時）・checkEffectToastsReviewでスクリーンショット出力先パス |

## テスト補助の保守

`tests/implementation/`は対象ソースと同じディレクトリ・ファイル名とする。同名のソースがないテストは次の14件で、整理が完了するまでの例外とする。例外は対象ソースへの対応付け（分割・改名・対象ソースの新設）で解消し、新規テストは同名ソースに対応させる。

例外14件: `devServer.test.js`、`dice/readyMotion.test.js`、`dice/scaledField.test.js`、`game/achievementStaging.test.js`、`game/dayStart.test.js`、`game/deckEvents.test.js`、`game/journalEngine.test.js`、`game/largePalette.test.js`、`game/rollRequests.test.js`、`game/startRoll.test.js`、`game/translations.test.js`、`paintingImageSizes.test.js`、`ui/settings.test.js`、`verificationRunner.test.js`（対象は`scripts/lib/verificationRunner.cjs`）。

`tests/helpers/loadOrchestrator.js`は相対import・CSS・Vite環境値・指定依存の置換だけを行い、製品の分岐や状態管理を変更しない。最小DOM・カード代替を使うテストはロジックと状態遷移を確認し、Canvas・Worker・実配置・入力・フォーカス・アクセシビリティは実ブラウザー検証で確認する。

結合検証は日次開始、開始ロール、リロール／獲得、達成時の消費と効果、日次配分・ドロー・再構成、多ダイス、停止後の準備演出、拡大ダイス場、Vite保存API、素材寸法、終了結果から記録への集計（実ゲーム）を扱う。`tests/implementation/verificationRunner.test.js`は子プロセス・ログ・結果・所有サーバーの後片付けを検証する。結合検証の目的と境界は各仕様の検証節に記載する。

要求の入口は`tests/spec/rules_01_*.test.js`、`effects_06_*.test.js`・`effects_07_game_other.test.js`、`tests/implementation/icons/`と各仕様のブラウザー検証。要求02〜05の条件単位の結果は実装報告へ記録する。要求全体の適合は、章別テストと各仕様のブラウザー検証の結果を合わせて判断する。
