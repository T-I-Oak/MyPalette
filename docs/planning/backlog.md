# バックログ

## 要望・バグ指摘

以下の分類と順序で開発を進める。既知のバグは最優先とし、先頭に置く。実装基盤の改善は追加機能の後に扱う。ただし、アチーブメントはオーナーの指定により開発項目の最後に置く。各項目の具体的なスコープと完了条件は、着手する計画フェーズで定める。

### 1. バグ修正

なし。

### 2. 追加機能

ゲームの評価とUIの実装を経て、以下の追加要素を実装する。具体的な内容と完了条件は、各項目の着手時に定める。

なし。

### 3. 実装基盤の改善

#### MP80-05: 裸のcatchの捕捉範囲を絞る

- `main.js`・`createSettings.js` の裸のcatchが外界エラーとプログラムのバグを区別していない点を直す（v0.80定期見直し S-9）。捕捉範囲を絞り、バグは顕在化させる。

#### MP80-07: 小ヘルパーを共通モジュールへ寄せる

- 改善（v0.80定期見直し S-2）: 要素生成の複製（5ファイル）、ボタン生成の複製（3複製）、inertの退避・復元（4箇所）を整理する。DOM生成の最小ヘルパーとinert退避を共通モジュールへ寄せる。
- 範囲は新規画面群から始める。

#### MP80-08: 絵画要素の生成を一本化する

- 改善（v0.80定期見直し S-3）: `resultJournal.js` の同一処理を `paintingArtworkElement` へ寄せ、`Card.js` はaltを引数化して寄せる。
- 要素生成のテスト追加とあわせて行う。現在、要素生成の単体テストはない。

#### MP80-09: クラス名と質感の責務を揃える

- 改善（v0.80定期見直し S-7の改名分）: `RerollOverlay` 等のリロール専用の確認UIクラス名を汎用名へ改名し、定義を `view.css` から適切な場所へ移す。検証スクリプト・テストの参照も更新する。
- 改善（v0.80定期見直し S-6）: `texture-records`（実体はコルクボード質感）を意味名へ改名し、枠幅は機能側へ移行する。`.GalleryStatistics.texture-paper` の上書きも解消する。
- 見た目に関わるため、オーナー確認が要る。

#### MP80-10: 機能クラス内に残る質感指定の分離（style.css／view.css側）

- 改善（v0.80定期見直し D-4）: CSSの責務分離として、機能クラス内に残る質感指定を分離する。判断基準はスタイルガイドの層分離であり、構造はlayout層、線の太さ・様式・色や質感は質感層に置く。
- spec/11の責務分離が未完了である旨の宣言はv0.80定期見直しで除去した。残る分離はMP80-10〜MP80-12で扱う。

#### MP80-11: 色リテラルのテーマ変数化（card.css、titleScreen.css等）

- 改善（v0.80定期見直し D-4）: CSSの責務分離として、色リテラルをテーマ変数へ寄せる。判断基準はスタイルガイドの層分離であり、構造はlayout層、線の太さ・様式・色や質感は質感層に置く。

#### MP80-12: layout層に混ざった線・色の指定の質感層への移行

- 改善（v0.80定期見直し D-4）: CSSの責務分離として、layout層に混ざった線・色の指定を質感層へ移す。判断基準はスタイルガイドの層分離であり、構造はlayout層、線の太さ・様式・色や質感は質感層に置く。

#### MP80-13: 検証スクリプトの整理

- 改善（v0.80定期見直し D-5／S-8）: `checkCardScene.cjs`／`checkCardSceneLimits.cjs` への単なるrequireである互換入口スクリプト8件の削除候補。対象は `scripts/check/checkAchievementMaterials.cjs`、`checkConsecutiveAchievements.cjs`、`checkDeckMotion.cjs`、`checkDiscardMotion.cjs`、`checkRecycleMotion.cjs`、`checkStockArea.cjs`、`checkStockDiscardMotion.cjs`、`checkStockMotion.cjs` である。
- 選定表とspec引用は、v0.80定期見直しで実スクリプトへ向け直した。
- 改善（v0.80定期見直し S-10）: 新規checkスクリプトで `msedge` 固定と環境変数方式が混在している。Edgeのない環境では半分が動かないため、ブラウザーチャンネル指定方式を統一する。

#### MP80-14: テスト命名を対象ソース名へ寄せる（3件）

- 改善: `tests/implementation` 配下で同名のsrcがないテストのうち、対象ソース名へ寄せるもの（3件）を整理する。対象は `devServer.test.js`（`cardSettingsPlugin` へ）、`verificationRunner.test.js`（`scripts/lib/verificationRunner.cjs` に対応する名前・置き場所へ）、`ui/settings.test.js`（`createSettings` へ）である。

#### MP80-15: テスト命名を要求テストへ移す（10件）

- 改善: `tests/implementation` 配下で同名のsrcがないテストのうち、流れの確認として要求テスト（`tests/spec`）へ移すもの（10件）を整理する。対象は `dice/readyMotion.test.js`、`dice/scaledField.test.js`、`game/achievementStaging.test.js`、`game/dayStart.test.js`、`game/deckEvents.test.js`、`game/journalEngine.test.js`、`game/largePalette.test.js`、`game/rollRequests.test.js`、`game/startRoll.test.js`、`paintingImageSizes.test.js` である。

#### MP80-16: translationsの束ねを分割する

- 改善: `game/translations.test.js` をカード名・ゲーム文言・カード文言のリソースごとに分割する。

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
