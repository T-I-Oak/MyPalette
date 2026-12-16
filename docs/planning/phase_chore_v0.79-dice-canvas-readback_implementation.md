# DICE-01 実装報告（0.79.1）

## 状態

0.79.0の実装終了後、レビュー指摘R1により実装へ戻った。0.79.1で比較器の判定マスク差を合否へ反映した。2026-12-16、提示した引継ぎ草案への「ok」により今回の実装フェーズの終了承認を得た。承認済みの引継ぎ書は次フェーズを「レビュー」として保存する。DICE-UX-01の受け入れを維持し、旧版との厳密比較は不一致のまま記録する。DICE-01はバックログに維持し、公開は行わない。以下の0.79.0の記録は前回の検証履歴であり、今回の結果は末尾に分けて記載する。

## 実装

- package.jsonとpackage-lock.jsonを0.79.0へ更新。
- 通常面の着色合成Canvasを初回の`getContext`から`willReadFrequently: true`で初期化。
- 特殊面は`specialIconCanvas()`の省略可能な第3引数で初回コンテキストへ設定を渡す。パレットの32px効果プレビューと`faceCanvas()`は既定設定のまま。
- 色変換・合成順序・判定閾値・キャッシュキーと破棄契約に変更なし。共通リポジトリと要求仕様に変更なし。
- `checkDiceCanvasReadback.cjs`と利用手順を追加。厳密比較の期待値は緩和していない。

## 実行環境と比較基準

2026-12-16（日本時間）、Windows、Node v25.6.1、Edge/Chromium 158.0.4370.61。
Playwrightは`C:/Users/tioak/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`を環境変数`MYPALETTE_PLAYWRIGHT_MODULE`に指定。専用開発URLは`http://127.0.0.1:5173/MyPalette/`。ブラウザーは毎回新規の分離コンテキスト。

製品コード変更前に以下を実行し、全28種の寸法、PNG、正規化した全画素位置の判定、透明・不透明領域を採取した。

```text
node scripts/check/checkDiceCanvasReadback.cjs http://127.0.0.1:5173/MyPalette/ tmp_dice_canvas_baseline.json --capture
```

比較基準は`tmp_dice_canvas_baseline.json`。旧コードをブラウザー内のルート置換だけで再現した再採取`tmp_dice_canvas_legacy_repeat.json`とも全28種の画像・判定が厳密一致し、基準の再現性を確認した。製品へ検証分岐を追加していない。

## 対象テスト

`node --test tests/implementation/dice/colorizeGrayscale.test.js tests/implementation/dice/resultHitTesting.test.js`：6件成功。

## 全テスト・本番検証

`npm.cmd run verify`初回は全439テスト成功、本番ビルド成功、本番起動成功、本番入力制御成功、プレビュー停止成功。
証跡：`tmp_verification/2026-12-16T00-50-13-873Z-63896/result.json`と工程ログ。本番専用URL：`http://127.0.0.1:56261/MyPalette/`。
最終文書・検証スクリプト更新後の再実行も全439テスト、本番ビルド、本番起動、本番入力制御、停止が成功した。
最終証跡：`tmp_verification/2026-12-16T00-52-44-744Z-63552/result.json`と工程ログ。本番専用URL：`http://127.0.0.1:61632/MyPalette/`（停止済み）。
受け入れ記録の反映後も`npm.cmd run verify`を再実行し、全439テスト、本番ビルド、本番起動、本番入力制御、専用プレビュー停止がすべて成功した。最新証跡：`tmp_verification/2026-12-16T01-01-53-028Z-23824/result.json`と工程ログ。本番専用URL：`http://127.0.0.1:52052/MyPalette/`（停止済み）。

## 追加の操作検証

`node scripts/check/checkDiceHitTesting.cjs http://127.0.0.1:5173/MyPalette/`：成功。32条件の画面寸法・倍率・通常／動きを減らす設定で、通常面・特殊面・透明領域・重なり・背後のアイコン／本体への入力・DOM順反転、マウスと合成タッチを検証。

## 追加の演出検証

`node scripts/check/checkDiceResultAnimation.cjs http://127.0.0.1:5173/MyPalette/`：成功。物理ロール、通常／特殊面の出現と浮遊、再描画・A/B・寸法変更、吸収、同一出目の再表示、消費・再利用、動きを減らす設定を検証。

## 追加のCanvas比較（不一致）

```text
node scripts/check/checkDiceCanvasReadback.cjs http://127.0.0.1:5173/MyPalette/ tmp_dice_canvas_baseline.json
```

終了コード1。全28種の復号画素が旧版と異なり、特殊面10種の判定マスクも一部異なる。期待値を緩和せず失敗として記録する。

一方、比較スクリプト内で次は成功した。

- 全28種と破棄後の全28種の初回コンテキスト設定・属性が`willReadFrequently: true`。
- 寸法維持、全画素の判定が実際に生成された画像のアルファと一致、透明領域と範囲外を除外。
- 同一面の取得はCanvasを再生成せず、破棄後は全28種を再生成し、修正後同士では画像が一致。
- 共有描画の既定の属性と256／64／32px寸法を維持。
- コンソールを抑制せず収集し、変更前に再現した読み取り警告は変更後0件。ページ例外0件。

証跡：`tmp_dice_canvas_readback/comparison.json`、`current.json`、`pixel-differences.json`、`boundary-analysis.json`、`console.json`、`baseline-console.json`、`comparison.png`。

## 差の調査と受け入れ

旧コードの再採取は基準に完全一致し、読み取り設定の追加だけで差が発生することを確認した。描画をCPUで処理する設定に伴う色の丸めと輪郭のラスタライズ差と判断する。PNGの圧縮表現だけの差ではない。

- 通常面18種：アルファ・全判定マスクは一致。RGBの差は1面665〜1810チャンネル、最大差42/255。低アルファ画素の非乗算RGB差も含む。
- 特殊面10種：256×256の各判定マスクで、名声220画素、獲得系各74画素、ドロー40画素、リロール7画素が異なる。全差分は旧マスク上の反対値からチェビシェフ距離1px以内に収まる。各画像の形状・寸法・内容を比較画像で確認したが、厳密な判定維持を満たしたとは扱わない。
- 生成された画像に対するクリックの整合性と実入力は成功している。旧画像と同じ輪郭画素での判定とは区別する。

計画の「全28種の画素判定が維持される」に関わるため、比較資料と差の範囲を提示して判断を求めた。2026-12-16、オーナーの「受け入れで良いです」によりDICE-UX-01を受け入れとして記録した。調査済みの描画差・輪郭端の判定差を許容する判断であり、厳密比較が成功したとは記録しない。製品コード・比較の期待値は変更せず、バージョンは0.79.0を維持する。

## オーナー判断の対象

DICE-UX-01（0.79.0）：読み取り設定による輪郭端の表示・判定差。比較画像の各組は左が変更前、右が変更後。PC／モバイルで製品側の処理分岐はない。最大画像寸法256pxに対する上記の差について、2026-12-16に「受け入れで良いです」と回答を得た。判断は受け入れ、追加修正なし。未回答の項目・未対応フィードバックはない。新しいルール・UI・文言・操作の追加はない。

## 環境制約・後片付け

サンドボックス内ではEdge起動時にアクセス拒否、ローカルHTTPにソケット制限が発生した。ブラウザーと専用サーバーを昇格実行して検証を実施した。初回の起動失敗を検証成功に含めない。
Safari、iOS／Androidの実機は未実施。合成タッチと実機確認を区別する。性能改善は未測定で保証しない。
カード設定・評価データの開始時SHA256：

```text
public/data/cards.json: 6722C57712ACE103795F6291E7A45A52C183CCC4B95E8CEA00A628A9FEBDEE87
dev-data/effect-evaluation.json: F99A1F9B38A0F2BAA35A17077B8883A04ED92B3FBAF08D7348DB6DE629DD1A89
```

専用開発サーバーはCtrl+Cで停止し、5173番の待受がないことを確認した。サンドボックス内で最初に起動したサーバーも停止済み。両回の必須検証の本番プレビューも自動停止成功。最終ハッシュは両ファイルとも開始時と一致した。`git diff --check`成功。常用サーバーを停止・再起動していない。一時成果物はignore対象であり追跡しない。

## 0.79.1 レビュー指摘R1への対応

2026-12-16、実装開始への合意後にpackage.json・package-lock.jsonを0.79.1へ更新した。画像差のassertに加え、判定マスク差が0であることを独立にassertする。判定ビット列は両者の最大長まで比較し、短縮・延長も不一致とする。重複していた警告assertを判定マスクのassertへ置き換えた。製品の描画・クリック判定・キャッシュは変更していない。

### R1の再現・回帰検証

`node scripts/check/checkDiceCanvasReadbackRegression.cjs http://127.0.0.1:5173/MyPalette/`を実行。修正前は判定の先頭ビットだけを反転した基準で比較器が終了0を返すことを再現し、回帰検証は終了1となった。証跡は`tmp_dice_canvas_regression-J8k3tc/`。

修正後は同じコマンドが終了0。`tmp_dice_canvas_regression-bqHCyq/result.json`と各ケースのstdout・stderr・comparison.jsonを確認した。

- 同じ製品コードから採取した画像・全判定マスクが完全一致する基準：終了0、PASS、成功result.jsonを確認。
- 画像を変えず判定ビットだけを反転／マスクを1文字短縮／1文字延長した3基準：各終了1。exactPixelsはtrue、exactHitMasksはfalse、PASS出力・成功result.jsonは生成されない。
- 各ケースを別の一時ディレクトリで実行し、前のケースの成功結果が混ざらないようにした。

### 0.79.1 対象テスト

`node --test tests/implementation/dice/colorizeGrayscale.test.js tests/implementation/dice/resultHitTesting.test.js`：6件成功。

### 0.79.1 旧版との厳密比較

`node scripts/check/checkDiceCanvasReadback.cjs http://127.0.0.1:5173/MyPalette/ tmp_dice_canvas_baseline.json`：終了1、全28種の復号画像の差を検出。受け入れ済みの不一致を成功に変えていない。証跡は`tmp_dice_canvas_readback/comparison.json`と`pixel-differences.json`。警告・ページ例外0件、初回属性・全画素の描画アルファとの整合・キャッシュ再利用と破棄後の再生成は成功。

### 0.79.1 必須検証と後片付け

同じWindows・Node・Playwright・Edge環境で`npm.cmd run verify`を実行し、全439テスト、本番ビルド、本番起動、本番入力制御、専用プレビュー停止がすべて成功した。証跡は`tmp_verification/2026-12-16T02-08-21-605Z-56620/result.json`と工程ログ。本番専用URLは`http://127.0.0.1:51349/MyPalette/`（停止済み）。今回の変更は比較器と回帰検証・文書・版のみのため、製品の操作・演出に対する追加検証は0.79.0の結果を参照し、再実行しない。新しいUX受け入れ対象はなく、DICE-UX-01の受け入れを維持する。Safari・モバイル実機は未確認のまま。

専用開発URL`http://127.0.0.1:5173/MyPalette/`はCtrl+Cで停止し、待受がないことを確認した。常用サーバーの操作なし。カード設定と評価データのSHA256は前回記録と一致し、保存済みデータの変更なし。`git diff --check`成功。レビュー報告は変更せず、R1の対応根拠を本報告に追記した。引継ぎ草案の承認に基づき、引継ぎ書を更新して終了コミットへ含める。
