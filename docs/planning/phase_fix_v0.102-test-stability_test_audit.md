# MP100-01 テスト区分・宣言の確認記録

基準HEADは2d69f67f4b6a2d8ca2561cd2f625e2b344c457b9。implementation/specのalways 215区分を確認し、直接のブラウザー起動を含む34区分と、Node・代替境界・補助経由の181区分を区別した。下表は後者の全件で、always/changed併設も含む。ブラウザー区分はDOM/CSS/Canvas/Worker等への接続として維持した。新規testRuntimeはCPU計算をchanged、Playwright解決をalwaysとした。

importしているだけでは接続保証とせず、入力から返す計算・状態・形式をchangedとした。対象内の計算が他モジュールの定数や入力fixtureを使うことだけではalwaysを維持しない。協働先への引渡し・応答・解放を確認するものは残した。

## 移動したケース

### cardData

AND/ORの正規化・不正演算子拒否をchangedへ。公開JSON・効果カタログ・初期カードとの照合はalwaysを維持。

- 目標のAND・ORの結合を保持してソートし、不正な演算子を拒否する

### cardSummary

目標のAND/OR文字列組立のみ。既存changedへ統合。

- ANDの組を縦棒のORで区切って表示する

### effectChoices

メタによる画材・色・補色の抽出をchangedへ。カタログのoptionsを引き渡す契約はalwaysを維持。

- 効果の画材・単色はメタに含まれる候補だけを返す
- 補色は2色とも含まれる組だけを選べ、候補なしでも既存設定を変更しない

### effectEvaluation

評価点の数量・符号・倍率計算と設定形式。カード生成は入力fixture。

- 効果別と特殊面別にプレイ時・達成時を独立設定し、小数を保存する
- 通常・色指定・画材指定の獲得を一時／永続と時機で分け、数量倍する
- 各ステップの時機別点に数量と符号付き名声量を掛け、ステップ倍率を掛けて合計する
- 空の効果は0点、未設定の効果・数量・評価点・倍率は0で補完しない

### game/cardScenePlans

入力スナップショットの差分・移設・ID保持という計算のみ。

- 後続のゲーム状態が進んでも表示のスナップショットを保持する
- 達成カードを同じIDで捨て札へ移し、残りのfieldを複製しない
- ストック取得の到着先を確定しても、次の公開は別の動作として保持する
- 出荷後もカードを同じIDで一つ保持する
- 1枚だけのストックでも、日末は公開カードを連続して裏返す対象にする

### game/dice

初期面と候補の組合せ・配列形式のみ。

- initial dice cover all pairs, each with six colors and two of each material

### game/endDayAttention

注目可否の状態判定。stepは入力fixtureで、呼出し契約をassertしていない。

- 手札の全カードを調べ、現在ステップだけを使う
- 場に達成可能なカードがあれば手札1枚・複数枚とも注目表示しない

### game/gameMessages

日誌句点という固定文字列形式をchangedへ。共通i18nとの言語切替はalwaysを維持。

- all journal sentences end with language-specific punctuation

### game/goals

AND/ORの選択集合計算・重複排除のみ。

- AND uses distinct unused dice; OR alternatives and exact selections

### game/infoLayout

日末信用リスクの状態からの計算。既存changedへ統合。

- 日末に減る信用は使用済み・特殊面・未確定のダイスを除いて求める

### goalChoices

メタによる候補抽出・不一致診断。カード生成は入力fixture。

- 目標の候補はメタで使用ありの画材・色だけを定義順で返す
- メタの選択を外すと候補から除外し、既存目標は変更せず不一致を検出する
- OR内の目標も照合し、未指定は不一致としない

### goalOrdering

キー順・AND/OR辞書順をchangedへ。保存API・確率計算との整合はalwaysを維持。

- 画材を第1キー、色を第2キーとし、未指定を各キーの末尾に置く
- ANDブロック内を先に並べ替え、ORブロックを辞書順・短い接頭辞優先で並べる

### goalProbability

ORを含む確率計算のみ。既存changedへ統合。

- ORは排他的ではなく、いずれかの組を達成すればよい

### scripts/lib/specialNoticesReviewFixture

生成ケースのID・集約・配列独立性という対象内の形式。

- catalog fixture includes aggregation, used exclusions and independent case data

### ui/screenLayout/ScreenLayout

割当矩形・倍率の計算。対象自身のareaDefinitionsとの照合は外部への引渡しではない。

- 算出した共通倍率を両端オフセットへ一度適用してから描画倍率を計算する
- 実際の割当矩形の制約を全エリアへ一度適用し低い画面でも内容を残す

### spec/effects_06_change_color

単色入力形式の許否のみchangedへ。保存・色定義・一覧表示の接続はalwaysを維持。

- 06.4.2 単色未設定は制作途中として許可し、補色指定・未知の色・項目欠落は拒否する

### spec/effects_06_use_dice

個数の入力形式のみchangedへ。保存・一覧表示・配布データ照合はalwaysを維持。

- 06.5 個数は未設定または1以上の安全な整数とする

## Node・代替境界・補助経由の確認範囲

| テスト（tests/からの相対パス） | 判定 | 根拠・維持する接続 |
| --- | --- | --- |
| [implementation/cardData.test.js](../../tests/implementation/cardData.test.js) | 一部changed・always維持 | AND/ORの正規化・不正演算子拒否をchangedへ。公開JSON・効果カタログ・初期カードとの照合はalwaysを維持 |
| [implementation/cardIcons.test.js](../../tests/implementation/cardIcons.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（共有アイコンはplanを渡し、個別アイコンは寸法変更時だけ再描画して監視を解除する） |
| [implementation/cardNames.test.js](../../tests/implementation/cardNames.test.js) | always維持 | 実ファイル・設定・入力記録との接続（公開カードIDと翻訳基盤の言語切替に対応する） |
| [implementation/cardSummary.test.js](../../tests/implementation/cardSummary.test.js) | changedへ移動 | 目標のAND/OR文字列組立のみ。既存changedへ統合 |
| [implementation/dev.test.js](../../tests/implementation/dev.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（開発入口の読み込みと委譲 ） |
| [implementation/devtools/formTextures.test.js](../../tests/implementation/devtools/formTextures.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（form tags receive their CSS contract without removing caller classes） |
| [implementation/dice/DiceGroup.test.js](../../tests/implementation/dice/DiceGroup.test.js) | always維持 | 全対象の確定によるPromise完了、未停止12秒・不適切静止0.8秒の再投入を個別に確認。確定済み対象の結果・姿勢を保持する |
| [implementation/dice/Die.test.js](../../tests/implementation/dice/Die.test.js) | always維持 | pending結果の解決・dispose時の中止応答という非同期の返答契約 |
| [implementation/dice/FaceSearch.test.js](../../tests/implementation/dice/FaceSearch.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（0件も返し、面変更・追加・削除を検索結果に反映する） |
| [implementation/dice/drag.test.js](../../tests/implementation/dice/drag.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（ポインタ座標はCSS拡縮された表示寸法からワールド平面へ変換する） |
| [implementation/dice/dragPosition.test.js](../../tests/implementation/dice/dragPosition.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（移動先での本体の重なりを防ぎ、途中のすり抜けと接触は許可する） |
| [implementation/dice/faceConditions.test.js](../../tests/implementation/dice/faceConditions.test.js) | always維持 | 効果定義・表示定義の対応（current catalog colors and materials are accepted together without dropping duplicate faces） |
| [implementation/dice/field.test.js](../../tests/implementation/dice/field.test.js) | always維持 | 位置指定の境界補正と、30個の実物理ロールの24秒分観測・拡大前後の領域保持。全個確定の期限とは分離する |
| [implementation/dice/geometry.test.js](../../tests/implementation/dice/geometry.test.js) | always維持 | ThreeのBoxマテリアル順と上面法線との外部定義照合 |
| [implementation/dice/orientation.test.js](../../tests/implementation/dice/orientation.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（各ローカル面を上に向けた姿勢と面インデックスが一致する） |
| [implementation/dice/paletteLayout.test.js](../../tests/implementation/dice/paletteLayout.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（準備時の回転頂点が収まり、必要量を超える投げ上げ余裕は確保しない） |
| [implementation/dice/pose.test.js](../../tests/implementation/dice/pose.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（ready pose updates a real Cannon quaternion and invalidates its world bounds） |
| [implementation/dice/resultGraphics.test.js](../../tests/implementation/dice/resultGraphics.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（素材取得、面ごとのcache、dispose、取得失敗の伝播 ） |
| [implementation/dice/searchMessages.test.js](../../tests/implementation/dice/searchMessages.test.js) | always維持 | 共通翻訳基盤・言語更新との接続（日本語で該当件数と0件を通知し、条件名も翻訳する） |
| [implementation/editor.test.js](../../tests/implementation/editor.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（一覧から編集し、一覧・カード切替後も変更と未保存警告を維持する） |
| [implementation/effectChoices.test.js](../../tests/implementation/effectChoices.test.js) | 一部changed・always維持 | メタによる画材・色・補色の抽出をchangedへ。カタログのoptionsを引き渡す契約はalwaysを維持 |
| [implementation/effectEvaluation.test.js](../../tests/implementation/effectEvaluation.test.js) | changedへ移動 | 評価点の数量・符号・倍率計算と設定形式。カード生成は入力fixture |
| [implementation/evaluationEditor.test.js](../../tests/implementation/evaluationEditor.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（evaluation inputs update only their field, preserve decimals and reject blank/nonfinite values） |
| [implementation/game/achievementMaterials.test.js](../../tests/implementation/game/achievementMaterials.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（素材のcapture/render/removeと中断時の非消費 ） |
| [implementation/game/boardAcquisition.test.js](../../tests/implementation/game/boardAcquisition.test.js) | always維持 | screenのpanelStateとopenPanel/closePanel呼出しの接続 |
| [implementation/game/cardActions.test.js](../../tests/implementation/game/cardActions.test.js) | always維持 | 操作providerの再取得・execute呼出し・再入拒否の接続 |
| [implementation/game/cardAlignmentPreferences.test.js](../../tests/implementation/game/cardAlignmentPreferences.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（整列は初期オフ、書き込み失敗時も同一タブへ通知し、他の保存値を保持する） |
| [implementation/game/cardDetail.test.js](../../tests/implementation/game/cardDetail.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（選択Stepを詳細へ渡し、action前のcloseと背景・購読の復帰を一度だけ行う） |
| [implementation/game/cardFacePose.test.js](../../tests/implementation/game/cardFacePose.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（反転途中だけ3D状態になり、表裏の停止角度で解除する） |
| [implementation/game/cardIconLayer.test.js](../../tests/implementation/game/cardIconLayer.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（Canvas座標とDPRを描画へ渡し、同一寸法の再描画を避けて監視を解放する） |
| [implementation/game/cardMessages.test.js](../../tests/implementation/game/cardMessages.test.js) | always維持 | 実ファイル・設定・入力記録との接続（全カード効果の日英説明に未解決の値や英語への日本語混入がない） |
| [implementation/game/cardScene.test.js](../../tests/implementation/game/cardScene.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（整列切替で位置・元の角度・カード個体を保ち、演出途中から選択モードへ到着する） |
| [implementation/game/cardSceneLayout.test.js](../../tests/implementation/game/cardSceneLayout.test.js) | always維持 | 協働先への引数・応答・生成物の接続（領域配置・画面矩形・プレイ姿勢の受渡しを各providerへ接続する） |
| [implementation/game/cardScenePlans.test.js](../../tests/implementation/game/cardScenePlans.test.js) | changedへ移動 | 入力スナップショットの差分・移設・ID保持という計算のみ |
| [implementation/game/cardSceneTimeline.test.js](../../tests/implementation/game/cardSceneTimeline.test.js) | always維持 | 協働先への引数・応答・生成物の接続（画像合成の待機中に破棄・再開始しても旧達成と表示を再開しない） |
| [implementation/game/confirmation.test.js](../../tests/implementation/game/confirmation.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（表示中は背景をinertにし、closeで元のinert状態へ戻して二重closeでも変えない） |
| [implementation/game/creditLossMotion.test.js](../../tests/implementation/game/creditLossMotion.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（credit flights delegate targets and impacts, and release every moving object on completion or failure） |
| [implementation/game/dayStartFlow.test.js](../../tests/implementation/game/dayStartFlow.test.js) | always維持 | 演出の完了・帰着・朝開始の協働コールバック接続 |
| [implementation/game/dayStartMotion.test.js](../../tests/implementation/game/dayStartMotion.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（日付更新・移動・元DOMへの復帰 ） |
| [implementation/game/deckLayout.test.js](../../tests/implementation/game/deckLayout.test.js) | always維持 | ScreenLayoutのdeck/discard寸法・stockMetricsとの整合 |
| [implementation/game/deckMotion.test.js](../../tests/implementation/game/deckMotion.test.js) | always維持 | stockTimingのlift/flip/staggerをdeckTimingへ引き渡す定義照合 |
| [implementation/game/dice.test.js](../../tests/implementation/game/dice.test.js) | changedへ移動 | 初期面と候補の組合せ・配列形式のみ |
| [implementation/game/diceListPreferences.test.js](../../tests/implementation/game/diceListPreferences.test.js) | always維持 | 共通DataManagerへの名前空間保存と再取得 |
| [implementation/game/diceListState.test.js](../../tests/implementation/game/diceListState.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（全6面を上面に向け、未確定の姿勢を出目として返さない） |
| [implementation/game/easel/createEasel.test.js](../../tests/implementation/game/easel/createEasel.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（固定寸法のカンバスが上下で接し、押さえ・ブロック・つまみが支柱につながる） |
| [implementation/game/easel/createPaintingCanvas.test.js](../../tests/implementation/game/easel/createPaintingCanvas.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（画像Textureの設定・差替え・所有するThree資源の破棄） |
| [implementation/game/easel/paintingPreview.test.js](../../tests/implementation/game/easel/paintingPreview.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（必要な画像層とsignalを渡し、合成順と一時Canvas解放を維持する） |
| [implementation/game/easel/paintingView.test.js](../../tests/implementation/game/easel/paintingView.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（CSS射影変換の四隅が3D平面の四隅の投影と一致する） |
| [implementation/game/effectDescriptions.test.js](../../tests/implementation/game/effectDescriptions.test.js) | always維持 | 実ファイル・設定・入力記録との接続（all effect descriptions support both languages, omit quantities and reuse special face definitions） |
| [implementation/game/effectNoticeQueue.test.js](../../tests/implementation/game/effectNoticeQueue.test.js) | always維持 | 実ファイル・設定・入力記録との接続（new notices immediately retire the previous toast and stale timers cannot hide the replacement） |
| [implementation/game/effectNotices.test.js](../../tests/implementation/game/effectNotices.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（renderer consumes events once and releases only the expired toast, then all resources on disposal） |
| [implementation/game/effects.test.js](../../tests/implementation/game/effects.test.js) | always維持 | makeDie/roll/draw/journalへの引渡し・応答 |
| [implementation/game/endDayAttention.test.js](../../tests/implementation/game/endDayAttention.test.js) | changedへ移動 | 注目可否の状態判定。stepは入力fixtureで、呼出し契約をassertしていない |
| [implementation/game/endDayControl.test.js](../../tests/implementation/game/endDayControl.test.js) | always維持 | 確認コールバック・キャンセル・実行・破棄の接続 |
| [implementation/game/engine.test.js](../../tests/implementation/game/engine.test.js) | always維持 | 実ファイル・設定・入力記録との接続（initial setup, cloned definitions and day start） |
| [implementation/game/flyerMotion.test.js](../../tests/implementation/game/flyerMotion.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（flyer work connects image stages, palette achievement and returning targets, then clears ownership once） |
| [implementation/game/galleryRecords.test.js](../../tests/implementation/game/galleryRecords.test.js) | always維持 | 協働先への引数・応答・生成物の接続（記録全体だけをリセットし、失敗時は保存値を保持、終了結果を1件目として再保存する） |
| [implementation/game/galleryScreen.test.js](../../tests/implementation/game/galleryScreen.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（記録の作品・選択サイズ・スクロール・終了を各境界へ渡し、監視を解放する） |
| [implementation/game/gallerySizePreferences.test.js](../../tests/implementation/game/gallerySizePreferences.test.js) | always維持 | 協働先への引数・応答・生成物の接続（gallery size owns only its key, initializes medium and delegates saved-value updates） |
| [implementation/game/galleryZoomMotion.test.js](../../tests/implementation/game/galleryZoomMotion.test.js) | always維持 | animateの向き・finished応答・cancel・動作軽減の接続 |
| [implementation/game/gameCardActions.test.js](../../tests/implementation/game/gameCardActions.test.js) | always維持 | sessionの現在状態とdispatch・選択要求の接続 |
| [implementation/game/gameData.test.js](../../tests/implementation/game/gameData.test.js) | always維持 | 協働先への引数・応答・生成物の接続（one DataManager owns the MyPalette namespace across callers） |
| [implementation/game/gameMessages.test.js](../../tests/implementation/game/gameMessages.test.js) | 一部changed・always維持 | 日誌句点という固定文字列形式をchangedへ。共通i18nとの言語切替はalwaysを維持 |
| [implementation/game/goals.test.js](../../tests/implementation/game/goals.test.js) | changedへ移動 | AND/ORの選択集合計算・重複排除のみ |
| [implementation/game/infoLayout.test.js](../../tests/implementation/game/infoLayout.test.js) | changedへ移動 | 日末信用リスクの状態からの計算。既存changedへ統合 |
| [implementation/game/infoPresentation.test.js](../../tests/implementation/game/infoPresentation.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（情報表示のリセット後も言語更新が続き、新しいゲームの名声と信用を読み上げる） |
| [implementation/game/paintingArtworkElement.test.js](../../tests/implementation/game/paintingArtworkElement.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（Step 0〜3の画像順、マスク、ドラッグ抑止、空の代替テキスト） |
| [implementation/game/paintingImages.test.js](../../tests/implementation/game/paintingImages.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（絵画取得はload・decode失敗と期限切れを共通代替画像に解決し、中断だけを区別する） |
| [implementation/game/paintingPreload.test.js](../../tests/implementation/game/paintingPreload.test.js) | always維持 | 協働先への引数・応答・生成物の接続（同一URLを共有し個別中断で他の利用者を壊さない） |
| [implementation/game/palettePresentation.test.js](../../tests/implementation/game/palettePresentation.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（roll要求と完了を橋渡しし、reset後の旧完了を捨てる ） |
| [implementation/game/paletteSnapshot.test.js](../../tests/implementation/game/paletteSnapshot.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（ゲームの確定スナップショットを同一IDの3D表示へ反映し、抽選しない） |
| [implementation/game/playAnimation.test.js](../../tests/implementation/game/playAnimation.test.js) | always維持 | requestAnimationFrameの初期時刻・予約解除と演出callbackへの接続 |
| [implementation/game/playCanvasEffects.test.js](../../tests/implementation/game/playCanvasEffects.test.js) | always維持 | 協働先への引数・応答・生成物の接続（replacement disposes the old canvas before creating and mounting the new one） |
| [implementation/game/recordsScreen.test.js](../../tests/implementation/game/recordsScreen.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（順位取得・代表作品・指標切替・終了と所有資源の解除を接続する） |
| [implementation/game/recycleMotion.test.js](../../tests/implementation/game/recycleMotion.test.js) | always維持 | deck配置とstock厚みを演出境界へ受け渡す契約 |
| [implementation/game/rerollControl.test.js](../../tests/implementation/game/rerollControl.test.js) | always維持 | 確認・状態の再取得とreroll実行の接続 |
| [implementation/game/resultCover.test.js](../../tests/implementation/game/resultCover.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（作品IDを完成画像へ結び、指定layoutを保持して描画監視を解除する） |
| [implementation/game/resultJournal.test.js](../../tests/implementation/game/resultJournal.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（日誌のイベントと代表作品を表示し、詳細・共有・終了へ接続して解放する） |
| [implementation/game/resultScreen.test.js](../../tests/implementation/game/resultScreen.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（画像待機・準備完了通知・背景復帰を一度だけ行う ） |
| [implementation/game/resultShare.test.js](../../tests/implementation/game/resultShare.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（share view waits for cover, connects controller states, language replacement and disposal） |
| [implementation/game/resultShareController.test.js](../../tests/implementation/game/resultShareController.test.js) | always維持 | 画像準備/共有API・言語更新・破棄による旧応答排除 |
| [implementation/game/resultShareService.test.js](../../tests/implementation/game/resultShareService.test.js) | always維持 | navigatorのclipboard/share/canShare・中断応答への接続 |
| [implementation/game/session.test.js](../../tests/implementation/game/session.test.js) | always維持 | 実ファイル・設定・入力記録との接続（all subscribers observe the same game after actions; inspection is read only） |
| [implementation/game/stockPresentation.test.js](../../tests/implementation/game/stockPresentation.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（公開カードのactionだけを接続し、layout値・倍率を固定層へ反映して解放する） |
| [implementation/game/translatedButton.test.js](../../tests/implementation/game/translatedButton.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（button keeps its action and identity while shared language changes its label） |
| [implementation/game/view.test.js](../../tests/implementation/game/view.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（正式presentationを初期化し、自動日次開始と物理ロール結果をsessionへ接続する） |
| [implementation/goalChoices.test.js](../../tests/implementation/goalChoices.test.js) | changedへ移動 | メタによる候補抽出・不一致診断。カード生成は入力fixture |
| [implementation/goalOrdering.test.js](../../tests/implementation/goalOrdering.test.js) | 一部changed・always維持 | キー順・AND/OR辞書順をchangedへ。保存API・確率計算との整合はalwaysを維持 |
| [implementation/goalProbability.test.js](../../tests/implementation/goalProbability.test.js) | changedへ移動 | ORを含む確率計算のみ。既存changedへ統合 |
| [implementation/iconPopovers.test.js](../../tests/implementation/iconPopovers.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（mouse hover, press and release restore the single description; click cannot pin） |
| [implementation/icons/catalog.test.js](../../tests/implementation/icons/catalog.test.js) | always維持 | 効果定義・表示定義の対応（icon catalog uses the same effect definitions as the game without a second list） |
| [implementation/icons/iconPlan.test.js](../../tests/implementation/icons/iconPlan.test.js) | always維持 | 効果定義・表示定義の対応（全効果の必須属性を検証し、数量や変更先を省略せず保持する） |
| [implementation/icons/quantity.test.js](../../tests/implementation/icons/quantity.test.js) | always維持 | 協働先への引数・応答・生成物の接続（quantity paints complete arrow outlines before foregrounds and keeps the numeric glyph last） |
| [implementation/icons/render.test.js](../../tests/implementation/icons/render.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（描画領域をCanvas変換へ渡し、文字・記号の描画APIへ委譲する） |
| [implementation/icons/reviewCases.test.js](../../tests/implementation/icons/reviewCases.test.js) | always維持 | 効果定義・表示定義の対応（review IDs are unique and every current effect and goal case produces a valid plan） |
| [implementation/main.test.js](../../tests/implementation/main.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（起動入口の準備・失敗復帰・ゲームへの引渡し ） |
| [implementation/public/data/cards.test.js](../../tests/implementation/public/data/cards.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（公開するカード設定を正式な読込APIが受理し、作品名を重複保存しない） |
| [implementation/public/data/project_info.test.js](../../tests/implementation/public/data/project_info.test.js) | always維持 | 実ファイル・設定・入力記録との接続（参照する素材が公開ディレクトリに存在する） |
| [implementation/public/data/update_history.test.js](../../tests/implementation/public/data/update_history.test.js) | always維持 | 実ファイル・設定・入力記録との接続（v0期間の公開履歴は空配列のままにする） |
| [implementation/scripts/cardSettingsPlugin.test.js](../../tests/implementation/scripts/cardSettingsPlugin.test.js) | always維持 | 実ファイル・設定・入力記録との接続（ベースパス配下の入口・設定・画像と同一Originの保存を実サーバーで確認する） |
| [implementation/scripts/checkVerification.test.js](../../tests/implementation/scripts/checkVerification.test.js) | always維持 | CLI引数から結果照合APIへの引渡しと終了値 |
| [implementation/scripts/lib/builtAssetRoutes.test.js](../../tests/implementation/scripts/lib/builtAssetRoutes.test.js) | always維持 | 実ファイル・設定・入力記録との接続（base and MIME map to exact files, queries do not change asset selection） |
| [implementation/scripts/lib/diceAcquisitionReviewFixture.test.js](../../tests/implementation/scripts/lib/diceAcquisitionReviewFixture.test.js) | always維持 | 実ファイル・設定・入力記録との接続（review fixture preserves its controls and does not edit saved cards） |
| [implementation/scripts/lib/diceEffectSelectionFixture.test.js](../../tests/implementation/scripts/lib/diceEffectSelectionFixture.test.js) | always維持 | 実ファイル・設定・入力記録との接続（review fixture preserves its controls and does not edit saved cards） |
| [implementation/scripts/lib/diceHitTestingFixture.test.js](../../tests/implementation/scripts/lib/diceHitTestingFixture.test.js) | always維持 | 実ファイル・設定・入力記録との接続（review fixture preserves its controls and does not edit saved cards） |
| [implementation/scripts/lib/diceListReviewFixture.test.js](../../tests/implementation/scripts/lib/diceListReviewFixture.test.js) | always維持 | 実ファイル・設定・入力記録との接続（review fixture preserves its controls and does not edit saved cards） |
| [implementation/scripts/lib/fullVerification.test.js](../../tests/implementation/scripts/lib/fullVerification.test.js) | always維持 | 実ファイル・設定・入力記録との接続（plan-only does not build, start browsers or read device evidence） |
| [implementation/scripts/lib/gitChanges.test.js](../../tests/implementation/scripts/lib/gitChanges.test.js) | always維持 | 実ファイル・設定・入力記録との接続（empty changes differ from missing base and failed Git access） |
| [implementation/scripts/lib/handStepReviewFixture.test.js](../../tests/implementation/scripts/lib/handStepReviewFixture.test.js) | always維持 | 実ファイル・設定・入力記録との接続（review fixture preserves its controls and does not edit saved cards） |
| [implementation/scripts/lib/sourceTestPlan.test.js](../../tests/implementation/scripts/lib/sourceTestPlan.test.js) | always維持 | 実ファイル・設定・入力記録との接続（real declarations match all product, verification, helper and public JSON sources once） |
| [implementation/scripts/lib/sourceTestReporter.test.js](../../tests/implementation/scripts/lib/sourceTestReporter.test.js) | always維持 | 実ファイル・設定・入力記録との接続（report preserves output and failures and never counts skip or todo as passed） |
| [implementation/scripts/lib/sourceTestRunner.test.js](../../tests/implementation/scripts/lib/sourceTestRunner.test.js) | always維持 | 実ファイル・設定・入力記録との接続（selected plans execute complete declared sections once and reject incomplete or duplicate plans） |
| [implementation/scripts/lib/sourceTestWorker.test.js](../../tests/implementation/scripts/lib/sourceTestWorker.test.js) | always維持 | 実ファイル・設定・入力記録との接続（実Worker内で宣言したケースとreportを完了し、呼出し元へログを返す） |
| [implementation/scripts/lib/specialNoticesReviewFixture.test.js](../../tests/implementation/scripts/lib/specialNoticesReviewFixture.test.js) | changedへ移動 | 生成ケースのID・集約・配列独立性という対象内の形式 |
| [implementation/scripts/lib/verificationEvidence.test.js](../../tests/implementation/scripts/lib/verificationEvidence.test.js) | always維持 | 実ファイル・設定・入力記録との接続（saved results detect content, docs, index, HEAD, common and environment changes after execution） |
| [implementation/scripts/lib/verificationRunner.test.js](../../tests/implementation/scripts/lib/verificationRunner.test.js) | always維持 | 実ファイル・設定・入力記録との接続（子プロセスのstdout/stderrと終了値を呼出し元へ返す） |
| [implementation/scripts/review/createAttentionReview.test.js](../../tests/implementation/scripts/review/createAttentionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createBoardLockReview.test.js](../../tests/implementation/scripts/review/createBoardLockReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createBoardMotionReview.test.js](../../tests/implementation/scripts/review/createBoardMotionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createCardInteractionReview.test.js](../../tests/implementation/scripts/review/createCardInteractionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createDiceAcquisitionReview.test.js](../../tests/implementation/scripts/review/createDiceAcquisitionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createDiceEffectSelectionReview.test.js](../../tests/implementation/scripts/review/createDiceEffectSelectionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createDiceHitTestingReview.test.js](../../tests/implementation/scripts/review/createDiceHitTestingReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createDiceListReview.test.js](../../tests/implementation/scripts/review/createDiceListReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createEffectToastsReview.test.js](../../tests/implementation/scripts/review/createEffectToastsReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createGalleryZoomSafeAreaReview.test.js](../../tests/implementation/scripts/review/createGalleryZoomSafeAreaReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合（失敗した検証記録とゲーム外のパスを拒否する） |
| [implementation/scripts/review/createHandActionReview.test.js](../../tests/implementation/scripts/review/createHandActionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createHandStepReview.test.js](../../tests/implementation/scripts/review/createHandStepReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createIconPressReview.test.js](../../tests/implementation/scripts/review/createIconPressReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createJournalHistoryReview.test.js](../../tests/implementation/scripts/review/createJournalHistoryReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createPaintingImagesReview.test.js](../../tests/implementation/scripts/review/createPaintingImagesReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createPaintingSizeReview.test.js](../../tests/implementation/scripts/review/createPaintingSizeReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createPaletteExpansionReview.test.js](../../tests/implementation/scripts/review/createPaletteExpansionReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createResultJournalReview.test.js](../../tests/implementation/scripts/review/createResultJournalReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createResultShareReview.test.js](../../tests/implementation/scripts/review/createResultShareReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createSpecialNoticesReview.test.js](../../tests/implementation/scripts/review/createSpecialNoticesReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createStockReview.test.js](../../tests/implementation/scripts/review/createStockReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/review/createUseDiceReview.test.js](../../tests/implementation/scripts/review/createUseDiceReview.test.js) | always維持 | 生成器をreviewGenerator補助経由で実行し出力・依存配線・生成JS構文を照合 |
| [implementation/scripts/test.test.js](../../tests/implementation/scripts/test.test.js) | always維持 | CLIの区分・対象をrunnerへ渡し終了値を返す接続 |
| [implementation/scripts/verify.test.js](../../tests/implementation/scripts/verify.test.js) | always維持 | 不正CLI引数を下流の実行前に拒否する入口の接続 |
| [implementation/settingsStorage.test.js](../../tests/implementation/settingsStorage.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（ゲーム用ファイルを読み込み、保存先へ45枚を送る） |
| [implementation/tests/helpers/canvas.test.js](../../tests/implementation/tests/helpers/canvas.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（Canvas呼出しを記録し、監視対象と上書きしたグローバルを復元する） |
| [implementation/tests/helpers/cardStub.test.js](../../tests/implementation/tests/helpers/cardStub.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（CardStub records call arguments and clears its old faces on a back render） |
| [implementation/tests/helpers/dom.test.js](../../tests/implementation/tests/helpers/dom.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（DOM helper preserves parent order, event disposal and existing globals） |
| [implementation/tests/helpers/loadOrchestrator.test.js](../../tests/implementation/tests/helpers/loadOrchestrator.test.js) | always維持 | 協働先への引数・応答・生成物の接続（loader replaces declared import boundaries while preserving literals, product body and source file） |
| [implementation/tests/helpers/reviewGenerator.test.js](../../tests/implementation/tests/helpers/reviewGenerator.test.js) | always維持 | 協働先への引数・応答・生成物の接続（生成先の書込を捕捉し、実ファイルを書き換えず不正な生成器名を拒否する） |
| [implementation/tests/helpers/sourceTests.test.js](../../tests/implementation/tests/helpers/sourceTests.test.js) | always維持 | 独立Nodeプロセスで宣言・区分登録・例外・パス対応を照合 |
| [implementation/ui/areaTransition/MoveArea.test.js](../../tests/implementation/ui/areaTransition/MoveArea.test.js) | always維持 | surface描画・MoveObject所有・予約解放の接続 |
| [implementation/ui/areaTransition/createDomTransitionSurface.test.js](../../tests/implementation/ui/areaTransition/createDomTransitionSurface.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（スクロールする描画ルートでは画面座標をルート内座標へ戻す） |
| [implementation/ui/areaTransition/createMoveManager.test.js](../../tests/implementation/ui/areaTransition/createMoveManager.test.js) | always維持 | 予約・移動・中断時の復帰/解放の接続 |
| [implementation/ui/areaTransition/index.test.js](../../tests/implementation/ui/areaTransition/index.test.js) | always維持 | 公開入口から移動先surface・倍率変換への接続 |
| [implementation/ui/browserInteraction.test.js](../../tests/implementation/ui/browserInteraction.test.js) | always維持 | DOMイベント・focus/zoom/dragの抑止と登録解除 |
| [implementation/ui/createSettings.test.js](../../tests/implementation/ui/createSettings.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（初回は日本語、設定を開く前に対応言語を登録し、共有の未対応言語を保持する） |
| [implementation/ui/dom.test.js](../../tests/implementation/ui/dom.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（createElementはタグとクラスを持つ要素を作る） |
| [implementation/ui/gameModal.test.js](../../tests/implementation/ui/gameModal.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（開くと背景をinertにし、閉じると背景が戻る） |
| [implementation/ui/localization.test.js](../../tests/implementation/ui/localization.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（言語変更は同じ操作要素・選択・リスナーを保持し、動的な値も更新する） |
| [implementation/ui/screenLayout/CanvasArea.test.js](../../tests/implementation/ui/screenLayout/CanvasArea.test.js) | always維持 | 描画callback・DPR・表示矩形/開閉の通知接続 |
| [implementation/ui/screenLayout/ScreenLayout.test.js](../../tests/implementation/ui/screenLayout/ScreenLayout.test.js) | changedへ移動 | 割当矩形・倍率の計算。対象自身のareaDefinitionsとの照合は外部への引渡しではない |
| [implementation/ui/scrollBar.test.js](../../tests/implementation/ui/scrollBar.test.js) | always維持 | DOM/Canvasへの出力・イベント・解放（スクロール通知・wheel・resize・disposeをDOMと監視へ接続する） |
| [implementation/ui/title/menuEntries.test.js](../../tests/implementation/ui/title/menuEntries.test.js) | always維持 | 協働先への引数・応答・生成物の接続（menu IDs, unlock defaults and artwork URLs connect to shipped assets under the Vite base） |
| [implementation/version.test.js](../../tests/implementation/version.test.js) | always維持 | 実ファイル・設定・入力記録との接続（ゲーム設定のバージョンが共通ライブラリに接続される） |
| [spec/effects_06_change_color.test.js](../../tests/spec/effects_06_change_color.test.js) | 一部changed・always維持 | 単色入力形式の許否のみchangedへ。保存・色定義・一覧表示の接続はalwaysを維持 |
| [spec/effects_06_dice_batch.test.js](../../tests/spec/effects_06_dice_batch.test.js) | always維持 | 実ファイル・設定・入力記録との接続（6.2 混在する獲得は通常候補だけを順に選び、全獲得を一括ロールする） |
| [spec/effects_06_game_dice.test.js](../../tests/spec/effects_06_game_dice.test.js) | always維持 | 実ファイル・設定・入力記録との接続（6.4–6.5 有効な確定面だけを対象にし、指定数不足と対象なしを処理する） |
| [spec/effects_06_refresh_dice.test.js](../../tests/spec/effects_06_refresh_dice.test.js) | always維持 | 実ファイル・設定・入力記録との接続（6.6 永続・一時の全使用済みダイスを出目を変えず再利用し、選択とリロールを行わない） |
| [spec/effects_06_use_dice.test.js](../../tests/spec/effects_06_use_dice.test.js) | 一部changed・always維持 | 個数の入力形式のみchangedへ。保存・一覧表示・配布データ照合はalwaysを維持 |
| [spec/effects_07_game_other.test.js](../../tests/spec/effects_07_game_other.test.js) | always維持 | 実ファイル・設定・入力記録との接続（7.3 step requests expose their effect and sequential requests accept same-step applications） |
| [spec/information_03_journal_events.test.js](../../tests/spec/information_03_journal_events.test.js) | always維持 | 実ファイル・設定・入力記録との接続（effect steps are tracked across retreat and re-arrival inside generators） |
| [spec/rules_01_components.test.js](../../tests/spec/rules_01_components.test.js) | always維持 | 実ファイル・設定・入力記録との接続（1.2 画材3種・色6種の18パターンから6面のダイスを構成する） |
| [spec/rules_01_day_start.test.js](../../tests/spec/rules_01_day_start.test.js) | always維持 | 実ファイル・設定・入力記録との接続（チラシ発注の準備後も制作を続け、信用減算後にストックを取得する） |
| [spec/rules_01_deck_events.test.js](../../tests/spec/rules_01_deck_events.test.js) | always維持 | 実ファイル・設定・入力記録との接続（初日の7枚受け入れと4枚ドローを実際の順序・stepで記録する） |
| [spec/rules_01_dice_acquisition.test.js](../../tests/spec/rules_01_dice_acquisition.test.js) | always維持 | 実ファイル・設定・入力記録との接続（1.4-4 一回の効果列では選択不要の全種類を先に獲得し、選択のたびに追加して最後に一回ロールする） |
| [spec/rules_01_game_flow.test.js](../../tests/spec/rules_01_game_flow.test.js) | always維持 | 実ファイル・設定・入力記録との接続（1.3 legal fixed-seed action sequences reach an ending without losing or duplicating cards/dice） |
| [spec/rules_01_large_palette.test.js](../../tests/spec/rules_01_large_palette.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合 |
| [spec/rules_01_public_information.test.js](../../tests/spec/rules_01_public_information.test.js) | always維持 | 実ファイル・設定・入力記録との接続（1.4-1 公開カウンターと各領域の枚数・カード情報を初日から保持する） |
| [spec/rules_01_roll_requests.test.js](../../tests/spec/rules_01_roll_requests.test.js) | always維持 | 実ファイル・設定・入力記録との接続（権利リロールは対象だけを待機させ、権利を一度消費し確定まで進行しない） |
| [spec/rules_01_start_roll.test.js](../../tests/spec/rules_01_start_roll.test.js) | always維持 | 実ファイル・設定・入力記録との接続（ターン開始は空中待機し、開始ボタンと全物理結果の確定まで後続処理を止める） |
| [spec/visual_02_achievement_staging.test.js](../../tests/spec/visual_02_achievement_staging.test.js) | always維持 | 実ファイル・設定・入力記録との接続（消費済みへの遷移と効果発動を分離し、描画待機中の他操作を拒否する） |
| [spec/visual_02_dice_ready_motion.test.js](../../tests/spec/visual_02_dice_ready_motion.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（停止姿勢からアイコンの帰還を待ち、連続して上昇・回転し、完了前のロールを拒否する） |
| [spec/visual_02_painting_image_sizes.test.js](../../tests/spec/visual_02_painting_image_sizes.test.js) | always維持 | 実ファイル・設定・入力記録との接続（作品の全ステップ画像はオリジナルのステップ3と同じ1536×1024で揃える） |
| [spec/visual_02_scaled_palette.test.js](../../tests/spec/visual_02_scaled_palette.test.js) | always維持 | Three/Cannon・ダイス群の実APIとの整合（拡大しても画像比率とダイスの余白を保つ） |

## filesの個別用途確認

宣言のfilesは任意関連情報として全宣言を確認した。省略/空配列を補完する変更や削除は行わない。明示的な関連情報8宣言は次の用途があるため維持した。source/test自身の自動登録、パス存在・symlink・リポジトリ内検査、直接同名選定を維持し、依存探索・filesによる選定拡大を追加していない。

| 宣言 | files | 維持理由 |
| --- | --- | --- |
| cardNames | public/data/cards.json | 公開IDと名前定義の照合対象 |
| probabilityDisplay | src/probabilityWorker.js / src/goalProbability.js / src/cardDifficulty.js | 表示とWorkerの関連計算の参照情報 |
| probabilityWorker | src/goalProbability.js | Workerが呼ぶ計算の参照情報 |
| public/data/cards | src/cardData.js | 公開JSONを正式読込APIで受理する契約 |
| public/data/project_info | public/assets | 公開紹介が参照する素材の存在 |
| public/data/update_history | package.json | v0の空履歴をバージョン設定と照合 |
| ui/title/menuEntries | public/assets/title | メニューの作品画像URLの存在 |
| game/galleryArtwork | public/assets/gallery/completion-ribbon.png | 描画に利用するリボン素材の関連情報 |

## 未使用変数と言語

元の未使用source定義8件のうち、dice/DiceScene、game/Card、game/diceList、game/handPresentation、game/playPresentation、ui/createTitleScreen、ui/screenLayout/createLayoutScreenの7件を削除した。game/resultShareImageの1件は追加した診断テストがloadOrchestratorへ渡す実参照として使用する。参照される残りのsource定義は維持した。

日本語/英語の既存テスト名は維持し、一括翻訳を行わない方針を作成契約へ記録した。
