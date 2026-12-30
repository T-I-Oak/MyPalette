# バックログ

## 要望・バグ指摘

以下の分類と順序で開発を進める。既知のバグは最優先とし、先頭に置く。実装基盤の改善は追加機能の後に扱う。ただし、アチーブメントはオーナーの指定により開発項目の最後に置く。各項目の具体的なスコープと完了条件は、着手する計画フェーズで定める。

### 1. バグ修正

なし。

### 2. 追加機能

ゲームの評価とUIの実装を経て、以下の追加要素を実装する。具体的な内容と完了条件は、各項目の着手時に定める。

なし。

### 3. 実装基盤の改善

#### MP100-02: 不要コードと置き場所を整理する

- 未使用テーマ変数`--ui-alternative-text`／`--ui-alternative-border`／`--ui-invalid-surface`／`--ui-inactive-text`は定義のみで参照がない。変数を消してspec/11の表から外すか、区切り側をこの変数へ寄せるか（色が変わる）を決める。
- `recordResult`（src/game/personalRecords.js）は製品・スクリプトから使われずテストだけが使う。消す場合はspec/25も同時に更新する。
- `createDocument`（src/cardData.js）と`createEvaluation`（src/effectEvaluation.js）は製品経路では未使用で、初期データ生成としてテストが多用している。消すのではなく置き場所を決める。`src/initialCards.js`ごと初期値の正本として残すなら、その旨をspec/08の記述と揃える。

#### MP100-03: DOMヘルパー共通化の取り残しを寄せる

- ローカル生成ヘルパーがCard.js `make`、createTitleScreen.js `element`（textが空文字・0のとき設定しない点でcreateElementと挙動が違う）、infoPresentation.js `element`、paintingCertificate.js `make`、icons/lab.js `element`、devtools/cardIcons.js `el`に残る。
- ボタン生成もcreateSettings.js（6箇所）、palettePresentation.js（4箇所）、confirmation.js、cardActions.js、cardDetail.js、galleryScroll.js、translatedButton.js、dev.js（4箇所）で手組みが残り、createButtonの利用はview／editor／diceListのみである。
- `createButton(undefined, action, false, className)`で書ける箇所から寄せ、titleの`element`のような挙動差は寄せる前に揃える。ボタン生成のたびにtabIndex=-1を設定し忘れる余地を無くし、フォーカス禁止を生成側で保証する。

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
