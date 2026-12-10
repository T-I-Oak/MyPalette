# ゲーム結果のシェア 実装報告

## レビュー指摘への対応（v0.69.1）

2026-12-10、同じ`feature/v0.69-result-share`でR01・R02へ対応した。package.json・package-lock.jsonと確認画面のバージョンは0.69.1。以下のv0.69.0の実装・検証履歴は履歴として保持し、1200×180等の過去の成功を現在の表示保証として扱わない。

### SHARE-01-R01

- `ResultShareConfirm .Button:focus`で標準枠を抑止し、`:focus-visible`でテーマ色`--ui-focus`の3px solid枠と3pxのオフセットを表示する。単にフォーカスを見えなくする対応にはしていない。
- Tab・Shift+Tabの2ボタン内循環、Escapeで閉じる、明示操作でのみXを開く挙動を維持した。
- 作業日誌仕様へ、共有確認が開いている間だけ許可する要素・操作（Tab・Shift+Tab・Enter・Space・Escape）、理由（投稿を開く／閉じるの選択）、背面への移動禁止と独自の表示を明記した。
- ブラウザーテストを先に追加し、既存のoutline:autoがsolidではないことを再現した。修正後は独自枠とフォーカス保持を確認した。

### SHARE-01-R02

- スマホ下限の目安はSE第2・第3世代相当375×667 CSS px。日誌・共有確認の代表条件を`scripts/lib/viewportCases.cjs`へ集約した。
- 検証は1200×800、800×1200、375×667、667×375、375×553、667×285、390×844、844×390の8viewport。375×553は縦のUI占有114px、667×285は横のUI占有90pxを想定したEdge上の検証であり、Safari実機のバー寸法を測った値ではない。
- 共有確認はborder-boxによる幅制限とdvhによる高さ制限を使い、短い横画面では余白・文字寸法を調整する。案内と44px以上の2ボタンが全体表示され、標準スクロールに依存せず到達できることを確認した。共有PNGは1584×1640pxを維持する。
- 検証手順、レイアウト仕様、日誌仕様、計画を是正した。要求仕様は変更していない。
- 既存ブラウザー検証の1200×180、320×568、320×480、290px幅等を通常利用の表示判定から除き、SE相当とUI占有想定の条件へ置き換えた。対象は日誌、固定倍率、カード表示・枚数、画面レイアウト、効果通知・アイコン、タイトル、ダイスリストの検証コード。
- handLayout・playLayout・stockLayout・specialFrameLayoutの極端な寸法は純粋な座標計算の境界テストとして維持し、端末での表示保証ではないことをコードと文書へ明記した。
- リサイズによる本文高さの変化ではscrollTopが上限へ補正される。確認を閉じるだけの位置保持と、回転による再配置を混同していた新規検証を是正し、同じviewportでの位置保持と確認中の回転を分けて検証した。

### 再検証

環境はNode.js v25.6.1、Edge 158.0.4370.61。既存3000番（PID 3176）を使用し、サーバーの停止・再起動・追加起動は行っていない。

| コマンド | 結果 |
| --- | --- |
| `node scripts/check/checkResultShareViewport.cjs http://127.0.0.1:3000/MyPalette/` | 日英×通常／動きを減らす×8viewportの32条件で成功。日誌の収まり・本文スクロール、確認全体とボタンの参照、独自フォーカス・Tab循環・Escape・閉じる、確認中のサイズ変更、終了・再開始を確認。Enterで閉じる・SpaceでX起動もスタブで検証する。 |
| `node scripts/check/checkResultJournal.cjs http://127.0.0.1:3000/MyPalette/` | 正式入口の信用減算→日誌、日英変更・詳細・スクロール保持・8viewport・終了／再開始・HMR破棄に成功。通常／動きを減らす双方を検証。 |
| `node scripts/check/checkResultJournalReview.cjs http://127.0.0.1:3000/MyPalette/` | 出荷0・1・2・3・20・44枚×8viewportの枠内配置、角度保持、タッチスクロール・つまみ・カード詳細に成功。 |
| `node scripts/check/checkResultShare.cjs http://127.0.0.1:3000/MyPalette/` | 日英8ケースのPNG、絵画全体の2倍サンプリング、固定寸法、実PNGコピー・読取り・貼り付け、共有例外と競合・破棄、共通代替画像に成功。比較ページはpackage.jsonのバージョンを使うよう是正した。 |
| `node scripts/check/checkFixedAreaScale.cjs http://127.0.0.1:3000/MyPalette/` | 通常／動きを減らす双方でPC・390px級縦横・375×553・667×285・A/B境界、固定倍率、詳細・選択・リロール中リサイズに成功。 |
| `MYPALETTE_CARD_CASE=667x285-reduce`および`667x285-no-preference`で`node scripts/check/checkCardReadability.cjs http://127.0.0.1:3000/MyPalette/` | 置換した横向きUI占有想定で静止・演出中のカード表示・面・枠・バージョン確認に成功。 |
| `node --test tests/implementation/game/resultShare.test.js` | 5件成功。 |
| `node --test tests/implementation/game/resultShare.test.js tests/implementation/game/handLayout.test.js tests/implementation/game/playLayout.test.js tests/implementation/game/stockLayout.test.js` | 18件成功。 |
| `npm.cmd test` | 全396件成功、失敗0。 |
| `npm.cmd run build` | v0.69.1の既定baseによる本番ビルド成功。 |
| `node --check`（変更した検証コード）・`git diff --check` | 構文と差分を確認。日誌・共有確認以外の条件置換した全UIスイートの通し実行までは行っていない。 |

ブラウザー検証の指定は既存と同じ`MYPALETTE_PLAYWRIGHT_MODULE=C:/Users/tioak/AppData/Local/Temp/mypalette-v027-playwright/node_modules/playwright`。詳細とスクリーンショットは`tmp_result_share_viewport/`、既存の日誌と共有PNGの証跡は`tmp_result_journal/`・`tmp_result_share/`に保存する。コピーは新規viewport検証ではスタブ、従来の共有検証では実コピーを区別する。外部への投稿は行っていない。

SHARE-01-V01・V02の受け入れ済み判断は維持し、再依頼しない。標準枠を置き換えた表示と短い横画面での収まりを提示する。実機Safari・iOS/iPadOS/Androidの端末共有・Mac実コピーの未確認事項は継続し、Edgeのviewport模擬を実機確認として扱わない。引継ぎ書は終了草案の承認まで変更しない。

## 初回実装内容（v0.69.0）

- 対象はSHARE-01、ブランチは`feature/v0.69-result-share`、設定・画面表示は`0.69.0`。
- `resultShareImage.js`で1584×1640pxのPNGを生成する。上からロゴ、33:26の表紙、`APP_COPYRIGHT`由来の著作権を配置する。背景はコルク色、著作権には紙色の下地を使う。
- `resultCover.js`へ初回確定済み配置を渡し、共有時の再抽選を防ぐ。computed style・タイトルの擬似要素・名声Canvasを画像へ含め、絵画は共通の取得・decode・期限・代替画像処理を利用する。
- `resultShareService.js`でPCのPNGコピーとモバイルのファイル共有を分岐する。PC表示iPadをモバイルとして扱い、端末共有のキャンセルは失敗案内を出さない。
- `resultShareConfirm.js`でコピー後の貼り付け案内と明示的なX起動を提供する。閉じる・EscapeではXを開かず、フォーカスは確認内に保持する。
- `resultShareController.js`で非同期処理の世代、共有の排他、PNG再利用、再試行、破棄を管理する。言語変更では画像と共有文を更新し、古い画像・通知を採用しない。前の端末APIが継続中なら新言語の共有も待機する。
- `resultShare.js`と`resultJournal.js`で事前準備、ボタンと案内、終了時の解放を接続する。状態案内の高さを確保し、準備完了時の紙の伸縮を防ぐ。
- 日英文言、作業日誌仕様、検証手順を更新した。要求仕様と他ゲーム・共通部は変更していない。

## 対象テスト

2026-12-10、Node.js v25.6.1、Edge 158.0.4370.61で実施。

| コマンド | 結果 |
| --- | --- |
| `node --test tests/implementation/game/resultShare.test.js` | 5件成功。生成・共有失敗と再試行、PNG再利用、世代競合、連打、破棄、PC/iPad分岐、キャンセル、非対応。 |
| `node scripts/check/checkResultShare.cjs http://127.0.0.1:3000/MyPalette/` | 日英×出荷0・1・3・45枚の固定寸法PNG、配置保持、共通代替画像の取得失敗・decode失敗・4000ms期限、ロゴ失敗と再試行、コピー確認とフォーカス、明示的X起動、権限拒否と再試行、共有中の言語変更・終了を確認。実PNGのクリップボード書込み・読取り・Ctrl+V貼り付けにも成功。 |
| `node scripts/check/checkResultJournal.cjs http://127.0.0.1:3000/MyPalette/` | 通常／動きを減らす設定、正式入口の信用減算から終了、背面保持・入力遮断、出荷0枚、本文・カード詳細・スクロール保持、日英、A/B・390×844・844×390・1200×180、終了・再開始、設定取得中HMR破棄に成功。 |
| `node scripts/check/checkResultJournalReview.cjs http://127.0.0.1:3000/MyPalette/` | 合成結果0・1・2・3・20・44枚×1200×800・390×844・844×390・1200×180で枠内配置と角度保持、Chromiumタッチ・つまみ操作・詳細参照に成功。 |
| `node scripts/check/checkResultPreparation.cjs http://127.0.0.1:3000/MyPalette/` | 高速・1800ms遅延・取得失敗・期限・準備中破棄・拡大中リサイズ・拡大中破棄の7条件に成功。 |

Playwrightは`MYPALETTE_PLAYWRIGHT_MODULE=C:/Users/tioak/AppData/Local/Temp/mypalette-v027-playwright/node_modules/playwright`を使用した。ブラウザーの共有APIスタブと実コピーの結果は分けている。X起動は引数を検査し、外部への投稿は行っていない。

証跡はignore対象の`tmp_result_share/`と`tmp_result_journal/`。生成PNGをブラウザーで直接開き、日英8ケースの一覧と名声Canvasの画素・タイトル装飾・ロゴ・著作権・枠内の絵画を目視確認した。APIの取消や非対応はユニットテストでも確認した。

## 全テスト

`npm.cmd test`: 396件成功、失敗0件。

初回のサンドボックス内実行では既存の実サーバーテストがlocalhost接続の`EACCES`で失敗した。接続制限を外して再実行し成功したため、ソースやテストの期待値は変更していない。

## 本番ビルドと公開base

- `npm.cmd run build`: 成功。最後は既定の`/MyPalette/`へ戻してビルドした。
- `DEPLOY_BASE_PATH=/MyPalette/preview/`を指定した`npm.cmd run build`: 成功。
- `MYPALETTE_VERIFY_DIST=1`で`node scripts/check/checkResultShareBuild.cjs http://127.0.0.1:3000/MyPalette/preview/`: 1200×800・390×844・844×390で、正式ゲーム進行→日誌→PNGコピーAPIのスタブ→終了に成功。1584×1640px、preview配下のロゴ解決、終了時の一時DOM解放を確認した。既存Originのブラウザー内だけでdistを配信し、公開していない。
- 装丁倍率の統一後に共有PNG検証、日誌配置・操作検証、全396テスト、本番ビルドを再実行して成功。ブラウザー実測で紙幅180・338・820・1488pxに対する角丸は1.09756・2.06098・5・9.07317pxとなり、共通の幅比例式と一致した。
- `git diff --check`: 成功。
- 常用3000番（既存PID 3176）を使用し、追加の開発・検証サーバーは起動していない。全テスト内のViteサーバーは既存テストのfinallyで停止する。

## オーナーへ提示したUXと対応

### SHARE-01-V01

- v0.69.0の日英×出荷0・1・3・45枚の生成PNG、共有文、ロゴ・表紙・著作権を提示した。
- 指摘「背景色と日誌の色がほぼ同じなので、日誌が溶け込んでしまいます。」に対し、共有画像の背景をコルク色へ変更した。
- 指摘「背景色が暗めなので著作権表示が見づらいです。」に対し、著作権に紙色の下地を付けた。
- 指摘「画像サイズが大きいと相対的に左のリングの幅が狭くなって不格好になります。」に対し、紙幅1488pxに合わせてリング・背表紙・罫線・角丸・紙の縁・影を通常幅820pxから約1.81倍へ拡大した。続く指示「統一してください。」によりゲームオーバー画面も同じ幅比例式へ統一した。紙幅820pxを基準に、画面ではスクロール操作領域32pxを除き、共有画像では親の内容幅を使う。
- 指摘「シェア画像に含まれる絵画の画像がひどい画質です。」を調査し、表示寸法405×270pxのCanvasに1536×1024pxの元画像を等倍描画して切り取っていたことをブラウザー検証で再現した。naturalWidth・naturalHeightで元画像の寸法を取り、元画像全体を高品質で最終表示寸法の2倍へ縮小して取り込むよう修正した（元画像よりは拡大しない）。全画像の原寸埋め込みでは45枚で準備期限を超えたため、2倍サンプリングで鮮明さと生成時間を両立させた。埋め込み解像度と全体縮小描画の検証を共有PNG検証へ追加した。
- オーナーから「画像はokです。」として絵画の画質を受け入れ。同時の「左側のリングの幅はまだ狭いです。」に対し、画面・共有画像共通でリングの横半径を9→18、背表紙幅を14→28、背景タイル幅を24→48（紙幅820px基準）へ拡大した。
- リング調整後の提示に対してオーナーから「ok」を受領。絵画画質の受け入れと合わせてSHARE-01-V01を受け入れとして記録する。
- 比較ページ: `http://127.0.0.1:3000/MyPalette/tmp_result_share/gallery.html`。

### SHARE-01-V02

- v0.69.0のコピー完了・貼り付け案内・Xを開く／閉じる、PCとモバイルの差、準備中・共有中・権限拒否・非対応・生成失敗・再試行を、模擬条件付き確認ページと再現手順で提示した。
- 指摘「CaWeBecomeHeroesと文言が違いませんか？」に対し、CanWeBecomeHeroesの`TrialResultShareConfirm.js`と`public/data/text/ui.json`を照合した。
- 見出し「結果をシェアする」、コピー本文「画像をクリップボードにコピーしました。\nXの投稿画面を開き、画像を貼り付けてください。」、失敗文、準備文、対応する英語を参照先と揃えた。ボタンの「Xを開く」「閉じる」も同じ文言を使う。日誌の既存「シェア」・追加の「再試行」・共有中の状態案内は本計画の操作に合わせる。
- CanWeBecomeHeroesに揃えた共有操作の案内画面の再提示に対し、オーナーから「ok」を受領。SHARE-01-V02を受け入れとして記録する。
- 確認ページ: `http://127.0.0.1:3000/MyPalette/tmp_result_share_review.html`。ゲーム開始→初日のロール後→左下の日誌検証→枚数と共有条件→日誌表示→シェア。条件変更は「最初から確認」で再読込する。模擬コピーは実クリップボードを更新しない。

## 担当側の未確認事項

- iOS/iPadOS/Androidの実端末共有、実SafariでのforeignObject描画と貼り付け。端末を利用できないため未確認として記録し、オーナーへ機能検証を移管しない。
- Mac実機での画像コピー・⌘V貼り付け。Windows Edgeの実コピー・Ctrl+V貼り付けとは区別する。

SHARE-01-V01・V02はともに受け入れ済み。保存済み引継ぎ書は草案承認まで変更しない。
