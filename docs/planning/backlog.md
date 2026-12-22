# バックログ

## 要望・バグ指摘

以下の分類と順序で開発を進める。既知のバグは最優先とし、先頭に置く。実装基盤の改善は追加機能の後に扱う。ただし、アチーブメントはオーナーの指定により開発項目の最後に置く。各項目の具体的なスコープと完了条件は、着手する計画フェーズで定める。

### 1. バグ修正

#### MP92-01: 作品拡大の操作ボタンと展示寸法にセーフエリアを反映する

- ギャラリー一覧と個人ランキングから開く共通の作品拡大画面で、固定余白のため「カード表示」と「戻る」の一部がセーフエリア外に出る。Edgeの667×375 CSS pxで、上24・右44・下34・左44pxの余白を模擬すると、両入口で再現した。MP80-09の自己レビューで発見し、改修前のmasterでも同じ位置で再現した。実端末での影響は未確認。
- 修正時は、操作列をセーフエリア内に置き、その操作列と余白を引いた表示領域を基準に、絵画・額縁・銘板・統計欄を含む展示全体の寸法を決める。絵画の3:2と展示内の比率を保ち、両入口で表示と操作を確認する。

### 2. 追加機能

ゲームの評価とUIの実装を経て、以下の追加要素を実装する。具体的な内容と完了条件は、各項目の着手時に定める。

なし。

### 3. 実装基盤の改善

#### MP80-09: クラス名と質感の責務を揃える

- 改善（v0.80定期見直し S-7の改名分）: `RerollOverlay` 等、共通確認UIが使うクラス名のリロール専用名を汎用名へ改名し、定義を `view.css` から適切な場所へ移す。検証スクリプト・テストの参照も更新する。
- 改善（v0.80定期見直し S-6）: `texture-records`（実体はコルクボード質感）を意味名へ改名し、枠幅は機能側へ移行する。`.GalleryStatistics.texture-paper` の上書きも解消する。
- 見た目に関わるため、オーナー確認が要る。

#### MP80-10: 機能クラス内に残る質感指定の分離（style.css／view.css／galleryScreen.css側）

- 改善（v0.80定期見直し D-4）: CSSの責務分離として、機能クラス内に残る質感指定を分離する。判断基準はスタイルガイドの層分離であり、構造はlayout層、線の太さ・様式・色や質感は質感層に置く。
- galleryScreen.css の `.GalleryTitle`（color/background/border/shadow）と `.GalleryStatistics`（枠幅）も対象に含める（v0.90定期見直し S-5）。
- spec/11の責務分離が未完了である旨の宣言はv0.80定期見直しで除去した。残る分離はMP80-10〜MP80-12で扱う。

#### MP80-11: 色リテラルのテーマ変数化（card.css、titleScreen.css等）

- 改善（v0.80定期見直し D-4）: CSSの責務分離として、色リテラルをテーマ変数へ寄せる。判断基準はスタイルガイドの層分離であり、構造はlayout層、線の太さ・様式・色や質感は質感層に置く。

#### MP80-12: layout層に混ざった線・色の指定の質感層への移行

- 改善（v0.80定期見直し D-4）: CSSの責務分離として、layout層に混ざった線・色の指定を質感層へ移す。判断基準はスタイルガイドの層分離であり、構造はlayout層、線の太さ・様式・色や質感は質感層に置く。

#### MP80-13: 検証スクリプトの整理

- 改善（v0.80定期見直し D-5／S-8）: `checkCardScene.cjs`／`checkCardSceneLimits.cjs` への単なるrequireである互換入口スクリプト8件の削除候補。対象は `scripts/check/checkAchievementMaterials.cjs`、`checkConsecutiveAchievements.cjs`、`checkDeckMotion.cjs`、`checkDiscardMotion.cjs`、`checkRecycleMotion.cjs`、`checkStockArea.cjs`、`checkStockDiscardMotion.cjs`、`checkStockMotion.cjs` である。
- 選定表とspec引用は、v0.80定期見直しで実スクリプトへ向け直した。削除時は、互換入口を実行対象に含む集合入口 `checkGameConnection.cjs` と `scripts/verification.md` の互換入口表・集合入口の説明もあわせて更新する。
- 改善（v0.80定期見直し S-10）: checkスクリプトでブラウザーチャンネル指定が混在している（`msedge` 固定31件、`chrome` 固定1件、環境変数方式でも既定値が他と違うもの1件）。Edgeのない環境では半分が動かないため、指定方式を統一する。

#### MP80-14: テスト命名を対象ソース名へ寄せる（3件）

- 改善: `tests/implementation` 配下で同名のsrcがないテストのうち、対象ソース名へ寄せるもの（3件）を整理する。対象は `devServer.test.js`（`cardSettingsPlugin` へ）、`verificationRunner.test.js`（`scripts/lib/verificationRunner.cjs` に対応する名前・置き場所へ）、`ui/settings.test.js`（`createSettings` へ）である。

#### MP80-15: テスト命名を要求テストへ移す（10件）

- 改善: `tests/implementation` 配下で同名のsrcがないテストのうち、流れの確認として要求テスト（`tests/spec`）へ移すもの（10件）を整理する。対象は `dice/readyMotion.test.js`、`dice/scaledField.test.js`、`game/achievementStaging.test.js`、`game/dayStart.test.js`、`game/deckEvents.test.js`、`game/journalEngine.test.js`、`game/largePalette.test.js`、`game/rollRequests.test.js`、`game/startRoll.test.js`、`paintingImageSizes.test.js` である。

#### MP80-16: translationsの束ねを分割する

- 改善: `game/translations.test.js` をカード名・ゲーム文言・カード文言のリソースごとに分割する。

#### MP90-01: 小ヘルパー共通化の取り残しを寄せる

- 改善（v0.90定期見直し S-1）: v0.89で共通化された `src/ui/dom.js` の `createElement` は text を受け取らず、同一実装の `el(tag, text, className)` が `src/game/view.js`、`src/editor.js`、`src/evaluationEditor.js` に残る。`button(text, action)` も view.js と editor.js に同型で残り、`src/cardIcons.js` の span 専用 `el`、`src/game/diceList.js` の `button(label, className)` も別形で残る。editor.js の inert 一括設定・無条件復元も共通の `makeInert` へ寄せられていない。
- `createElement` に text の任意引数を足すか別ヘルパーを用意し、上記を寄せる。`tabIndex=-1` の共通規約が片方だけ変わる事故を防ぐ。

### 4. アチーブメント（最後に対応）

#### MP40-19: アチーブメントを実装する

- 着手時の計画で、エスティメーションポーカーで3〜5程度の粒度の項目に分割する。

## オーナー検証

なし。

## 様子見メモ

開発項目ではなく、優先順位の対象外とする。再発時に通常構成での再現確認から再開する。

### MP28-02: iPad の Safari でプレイ中に突然タイトルへ戻る（原因未特定・現環境で再現せず）

- 経緯: iPad Safari で通常プレイ中に突然タイトルへ戻る現象が複数回発生した。保持ログでは日開始、着手・効果、達成、日末など複数の処理で旧ページの記録が途切れ、別ページIDで起動していた。手動の戻る操作や再読み込みではないとの報告。特定の操作や効果との因果関係は未特定。
- 調査: 解像度、リサイズ、WebGL・物理ロールの除去、Canvas削減、演出の比較を行ったが、原因と修正は確定していない。これらの調査用変更は最終実装に含めない。
- 現状: iPadOS更新の申告後、再発したv0.28.21の公開成果物をそのまま復元して通常プレイ22日・約22分を完走。さらに調査開始前の通常構成v0.28.5でも9日＋26日を完走したとの報告。環境変化の可能性はあるが、更新前後のOS版と原因は未特定。
- 対応: 原因未特定・現環境では再現しない状態として保留し、再発時に通常構成での再現確認から再開する。修正済みとは扱わない。
