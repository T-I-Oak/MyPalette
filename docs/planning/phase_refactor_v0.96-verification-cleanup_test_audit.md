# 毎回実行テストと追加検証の現状整理

## 調査範囲と判断基準

対象はv0.96.0の現在の作業差分。ソース・テストの修正、追加検証の削除、一括実行への追加は今回行っていない。新たな実行結果を得るための未実行67本の起動も行っていない。

判断基準は「必要な条件が毎回のテストで保証されているか」。ソースと同名テストの対応を入口にし、追加検証のassertionと既存テストの内容・代替依存を比較した。スクリプトが存在することや、同名テストがあることだけで必要・不要を判定しない。

対応一覧:

- [ソース169本とNodeテストの対応CSV](phase_refactor_v0.96-verification-cleanup_source_test_inventory.csv)
- [ブラウザー検証78本の内容・不足・重複・実行状況CSV](phase_refactor_v0.96-verification-cleanup_browser_test_inventory.csv)

CSVのブラウザー対象ソースは主な責務の対応で、依存する全ソースの列挙ではない。Node側の「明示参照」はimport・loadOrchestrator・ソース読込等のパス参照を抽出したもの。「依存経路」はソース内の参照をたどった静的な候補であり、カバレッジ測定結果ではない。代替依存・未呼出し・読込だけのテストがあるため、参照があるだけでは実行・検証済みとは扱わない。逆に「参照経路なし」も動的生成パスまで網羅した未実行の証明ではない。

## 毎回実行の入口

`package.json`の`test`は`node --test`。現在はtests/implementationの89ファイル、tests/specの19ファイル、計108ファイル。直近の記録では458件成功、失敗・中断・skip・todoはいずれも0。

`scripts/verify.cjs`は全Nodeテスト → 本番ビルド → 本番プレビュー → checkProductionStartup → checkBrowserInteractionを実行する。ブラウザー検証は本番モードの2本だけである。両スクリプトの開発者画面分岐はこの実行では対象外。

そのほかのcheck群については、docs/02.verification_workflow.mdとscripts/verification.mdが「変更内容に応じて選ぶ」と定めている。5回ごと等の周期・実行回数の保持・期限超過の検出は現在の入口にはない。ローカルの公開ワークフローは共通publish.ymlの呼出しであり、78本全件を呼ぶ設定ではない。

今回実行したのは、必須2本、追加のcheckGameConnectionとその配下6本、checkCardSceneLimits、checkDayStartの計11本。うち集合入口1本は固有のassertionを持たないので、実体の検証は10本。残る67本は今回の実行記録がない。「過去に一度も実行されていない」という意味ではない。今回実行済みのものも、環境変数による全分岐や全ブラウザーを実行したわけではない。

## 名前の対応から見える状態

src配下のJavaScript169本を比較した結果:

| 静的な対応 | ソース数 | 意味 |
| --- | ---: | --- |
| 同じ階層・名前の実装テストあり | 87 | 検証対象を探せる。検証の十分性は別に照合が必要 |
| 同名なし・別のテストに明示参照あり | 22 | 要求テスト、他名テストへの束ね、読込確認等が混在 |
| 同名なし・依存経路の候補だけあり | 34 | 実行・assertion到達・代替依存の有無を名前からは判断できない |
| Nodeテストへの参照経路を抽出できず | 26 | 毎回のNode保証の空白を調べる入口。必須ブラウザーで一部通るソースも含む |
| 合計 | 169 | 同名テストなしは82本 |

実装テスト89ファイルのうち残り2本はscripts/cardSettingsPlugin.jsとscripts/lib/verificationRunner.cjsへの対応。src以外のビルド・検証補助コード全体の単体テスト網羅性はこの169本の集計に含めていない。

srcのCSS32本は同名JavaScriptテストとの比較数から除外した。実CSS・寸法・重なり・描画の保証不足はブラウザー一覧の比較欄に含めた。PNG等の素材はソース数に含めず、画像寸法の要求テストと実描画検証の違いを別に扱った。

### 同名テストの有無だけでは誤判定する具体例

| 対象 | 毎回のNodeテストで確認していること | その結果だけでは確認していないこと |
| --- | --- | --- |
| game/recordsScreen.js | 同名テストはrecordDateの年月日・時分整形 | ランキング表示・表のスクロール・安全領域・フッター |
| game/resultShare.js | 同名テストがimportするのはresultShareControllerとresultShareService。再試行・排他・言語変更・共有API分岐を代替APIで確認 | resultShare本体の画面接続、PNG描画、画像埋込、実クリップボード |
| dice/DiceScene.js | searchMessages.test.jsでimportし、コンストラクターがfunctionであることだけを確認 | シーンを生成・操作した結果、出現/浮遊アニメーション、ヒット/タッチとの接続 |
| game/view.js | 同名テストでセッション/操作/演出待機を確認 | presentationを代替し、Card・cardDetail・通知も代替。正式描画/実inert/詳細画面全体の保証にはならない |
| game/cardScene.js | 同名テストで個体・所属・中断・参照段階等を確認 | Cardや配置等を代替。正式の画素・CSS・各フレームの実座標は別条件 |
| game/paintingArtwork.js | 層順・マスク式・固定寸法を確認 | CSSによるカード描画とCanvasの画素一致、GPUへの反映 |
| dice/resultHitTesting.js | 合成画素・代替SVG行列・重なり順位の計算を確認 | 実resultGraphicsが作る画素と、ブラウザーのCSS変形/DOM順/タッチの統合 |
| game/paintingImages.js | load/decode/timeout/abortと代替画像の返却をスタブで確認 | 詳細→達成→出荷→日誌に代替画像が実際に表示されること |

特にresultShareの例は、名前は対応していても現在の検証責務が分割先へ移っている。今回のMP80-14〜16で整理した対象とは別に、この対応も残っている。ここでは改名・分割を実施せず、現状として記録する。

### Node参照経路を抽出できなかった26本

次節の追加検証候補だけに限らず、入口や毎回の本番起動で通るものも含む。この一覧を、そのまま未テストソース数と読み替えない。

- appMetadata.js、main.js、dev.js
- dice/resultGraphics.js
- game/diceList.js、game/diceListPreview.js
- game/easel/createPaintingCanvas.js、game/flyerMotion.js
- game/galleryScreen.js、game/galleryScroll.js
- game/handPresentation.js、game/layoutPresentation.js、game/palettePresentation.js、game/playPresentation.js、game/playCanvasEffects.js、game/stockPresentation.js
- game/resultCover.js、game/resultJournal.js、game/resultScreen.js、game/resultShareConfirm.js、game/resultShareImage.js
- icons/lab.js、icons/reviewCases.js
- ui/createTitleScreen.js、ui/title/menuEntries.js、ui/screenLayout/createLayoutScreen.js

## 追加ブラウザー検証との内容比較

78本を静的に照合した暫定分類。これは実行・修正・削除の決定ではない。特に毎回化候補は、スクリプト全体をそのまま毎回起動するという意味ではなく、必要なassertionをNodeへ移すか、毎回のブラウザー検証へ統合するかを選ぶ対象である。

| 暫定分類 | 本数 | 読み方 |
| --- | ---: | --- |
| 毎回実行済み | 2 | ProductionStartup、BrowserInteractionの本番モード |
| 重複するNode条件と不足する実ブラウザー条件の分離・統合候補 | 60 | 状態計算は毎回確認済みでも、実DOM/描画/操作の条件が残る |
| 毎回保証の不足を埋める候補 | 9 | 毎回のNode・必須ブラウザーに対象条件が薄い、または見当たらない |
| 重複スモークの削除候補 | 3 | 確認ページ起動を含む狭いチェック。後述の条件付き候補 |
| 条件・副作用を分離して配置を決める候補 | 3 | 旧基準との比較、比較器の回帰、実クリップボード操作等 |
| 集合入口 | 1 | GameConnection。配下6本のケースを二重計上しない |
| 合計 | 78 | 全行のソース・対応テスト・比較根拠はブラウザーCSV参照 |

### 毎回化を優先的に検討できる9本

| check名（拡張子省略） | 不足している主な保証 |
| --- | --- |
| DiceResultAnimation | DiceSceneの結果出現・浮遊・吸収・再生・動作設定 |
| GalleryZoomSafeArea | 拡大画面の安全領域・スクロール保持・背景操作/保存不変 |
| HandStepNotice | ステップ選択通知の実配置・hover/press/touch/release |
| IconCleanup | 実ResizeObserverの所有・登録解除・再表示・局終了/再開 |
| PaintingCache | 旧寸法画像を保持した実描画とGPUテクスチャ再利用 |
| RecordsSafeArea | 同名Nodeテストが日付整形だけの画面に対する実配置/スクロール |
| ResultPreparation | 画像待機・失敗/timeout・最初の可視枠・最小演出時間・inert復元 |
| ResultShareBuild | 本番別baseからの共有PNG・ロゴ解決・退出 |
| TitleMenu | 1〜3項目と連続リサイズ・実画像比/列数/操作 |

この9本以外の60本にも独自条件がある。「9本以外は不要」という判定ではない。例えばダイスリスト・画像生成・cardDetailなどは、Node側に関連ロジックがあるため「分離・統合候補」に分類したが、画面全体が毎回保証されているわけではない。

### 重複が見える範囲と削除候補の限界

- checkBoardMotionReview: 確認ページでの開閉・45枚・版のスモーク。BoardMotion/CardSceneがより多くの製品条件を確認する。
- checkStockReview: 確認ページの着手→返却→取得のスモーク。StockAcquisition/StockEdgeCases/CardInteractionとの重複が大きい。
- checkPaintingSizeReview: 確認ページの作品選択・描き換え・復帰。実描画の画素/寸法はPaintingSizes/PaintingArtwork/PaintingCompletion側に条件がある。

これら3本の重複先も、現状は毎回実行ではない。したがって「毎回の既存テストだけで十分だから今すぐ削除できる」と判定したものは0本。確認ページ自体の維持要否を決め、必要な独自条件を毎回側へ移すことが削除の前提になる。確認ページの操作UIまで製品の保証に含め続ける必要があるかは別の判断である。

ほかにも、CardInteractionとStockAcquisitionの取得/交換、DiceAcquisitionとDiceAcquisitionBatchの候補/まとめロール、UseDiceとDiceEffectSelectionの選択/確定には重複がある。Nodeのengine・要求テスト・diceEffectSelection等にある論理assertionも重なる。一方、実パレット/リスト表示・ボタン・資源解放は同じ条件ではないので、スクリプト全体の削除根拠にはしていない。

### 実行時期を決める前に分離が必要な3本

- DiceCanvasReadback: 変更前の同一ブラウザー版による基準記録が前提。旧版との差分比較と、現行版だけで確認できる画素/ヒット/キャッシュ不変条件を分ける候補。
- DiceCanvasReadbackRegression: 上記の比較器がビット反転や長さ差を検出するかという検証ツール自身のテスト。製品の旧版比較と切り離して毎回化する候補。
- ResultShare: 実PNG生成は毎回保証が不足する。PNG生成の自動テストと、利用者の実クリップボードを書き換える操作、実端末共有を分ける候補。

長時間という理由だけで周期を割り当てる根拠は、現在の記録では不足する。未実行67本の所要時間は測っていない。直近の必須実行はNode約41秒、ビルド約5秒、本番起動約68秒、入力約6秒だったが、1回の値であり追加検証のコストを示すものではない。

## 保守状態について分かること・分からないこと

今回実際に失敗したPaletteArea・AutomaticRolls・DayStartの3本には、日末確認導入への追従漏れがあった。確認操作を補った後は成功した。

未実行67本について、現行の期待値が正しいか、前提ページが動くか、製品障害で失敗するかは未確認。静的な一覧に実行成功の意味を持たせていない。日末確認を経ず日次進行を待つコードがほかにも見えるが、確認理由が成立しないケースもあるため、実行せずに故障とは断定しない。

今回の棚卸しでは、未実行分を一律に修復する判断も、一律に削除する判断もしていない。ソース側から毎回保証が足りない条件を選び、既存追加検証からその条件だけを回収するか、毎回保証済みの重複を落とすかを判断できる状態に整理した。

## 調査と検証の記録

- ファイル一覧、package.json、verify.cjs、検証手順、78本のassertion・fixture・起動条件、対応Nodeテストのimport/代替依存・代表的assertionを静的に照合した。
- source CSVは169行、browser CSVは78行。対象パスの存在、ブラウザー一覧と実ファイル一覧の一致、分類数の合計を生成時に確認した。
- 同名・明示参照・依存経路の区分は全169本に付与したが、全ソースの全分岐カバレッジや全assertion同値性の証明は行っていない。これを根拠に「87本は十分テスト済み」「26本は完全未実行」とは判定しない。
- 今回追加したのは本報告と対応CSV2本。製品・テスト・実行設定はこの調査では変更していない。従来の実装差分は保持した。
- 文書追加後に`npm.cmd run verify`を再実行。全458テスト・本番ビルド・本番起動・本番入力制御がすべて終了コード0で成功、後片付けpassed。結果は`tmp_verification/2026-12-24T15-02-38-376Z-49544/result.json`。専用プレビュー`http://127.0.0.1:55343/MyPalette/`は終了時に停止した。この再実行で追加検証67本を実行済みに変更してはいない。
