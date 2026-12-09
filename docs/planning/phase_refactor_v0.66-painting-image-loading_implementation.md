# 絵画画像の取得と失敗時の扱いの共通化：実装結果

## 対象と変更

- 対象はPAINT-02、確認バージョンは0.66.0。package.jsonとpackage-lock.jsonを更新した。
- paintingImages.jsへURL、load/decode、4000msの期限、中断、成功・取得失敗・decode失敗・期限超過・中断の結果を集約した。
- Card（詳細を含む）、cardSceneの出荷絵画、resultCover、resultJournal、easel/paintingPreviewを接続した。resultScreenは結び付け済みの絵画とその他の画像を共通準備契約で待つ。
- HTMLとCanvasはmissingPaintingの同じ紙地・画像欠落マークを使う。HTML用PNGはCanvasから生成し、外部の代替素材を取得しない。途中ステップのレイヤーとマスクを保持する。
- カード再生成・裏向き専用化、詳細閉鎖、日誌破棄、カードシーンresetで画像待機を解除する。達成演出にはタイムラインのsignalを渡し、合成完了後にも中断を確認する。
- 失敗結果は代替画像へ進み、達成確定と出荷・移動を継続する。中断後の遅延完了は旧表示や達成を再開しない。
- 実装仕様23.painting_images.md、日誌仕様、検証手順、再現用スクリプトを更新した。
- 要求仕様とGameWorksOAKは変更していない。先読み・取得共有・並列数や保持量の制御・シェア機能は実装していない。

## 検証環境

Windows、Node.js 25.6.1、Vite 7.3.7、Edge 158.0.4370.61。ローカル開発URLはhttp://127.0.0.1:3001/MyPalette/。3000番は既存利用中のため、この作業では3001番を起動した。

ブラウザーのスクリプト実行では`MYPALETTE_PLAYWRIGHT_MODULE=C:/Users/tioak/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright`を指定した。Chromiumの画面寸法・動きを減らす設定を含む検証であり、実機Safariの検証ではない。実機Safariは利用できず未確認。

## 対象テスト

`node --test tests/implementation/game/paintingImages.test.js tests/implementation/game/cardSceneTimeline.test.js`: 24件成功。

共通取得処理は、実装前にテストを追加し、モジュール未実装による失敗を確認してから実装した。成功、読み込み済み、取得失敗、decode失敗、load後も延長しない期限、期限直前のload、複数画像の同時期限、中断済み・待機中・decode中の中断、遅延decode拒否、購読解除、HTMLの破棄、失敗直後の再結び付け、旧タイムラインの遅延完了を確認した。

## ブラウザー検証

下記コマンドのURL引数はいずれも`http://127.0.0.1:3001/MyPalette/`。

| コマンド | 結果 |
| --- | --- |
| `node scripts/check/checkPaintingArtwork.cjs <URL>` | 全45枚×Step0〜3のHTMLとCanvasの一致を確認。全180ケースで最大チャンネル差0 |
| 同上、`MYPALETTE_ARTWORK_IDS=A01`、`MYPALETTE_ARTWORK_FAILURE=all` | 全レイヤー失敗、全4ステップで画素差0 |
| 同上、`MYPALETTE_ARTWORK_IDS=A01`、`MYPALETTE_ARTWORK_FAILURE=partial` | Step3のみ失敗、全4ステップで画素差0 |
| `node scripts/check/checkPaintingCompletion.cjs <URL>`、`MYPALETTE_ARTWORK_IDS=A01` | Step2→3、3D完成テクスチャ、出荷Canvasへの引継ぎ、31フレーム、出荷1枚を確認 |
| `node scripts/check/checkCardScene.cjs <URL>` | 通常演出の達成・出荷・取得・交換・ドロー・再構成・片付け・resize・中断・45枚の同一性を確認 |
| `node scripts/check/checkCardSceneReduced.cjs <URL>` | 動きを減らす設定の着手・達成・出荷・片付け・再構成・モバイル寸法を確認 |
| `node scripts/check/checkResultPreparation.cjs <URL>` | 高速・1800ms遅延・取得失敗・4000ms期限・準備中破棄・拡大中のresizeと破棄を確認。期限ケースの表示完了は4623.5ms（拡大600msを含む） |
| `node scripts/check/checkResultJournal.cjs <URL>` | 通常／動きを減らす設定の正式終了・背面保持・0枚・記録・詳細・言語・寸法変更・終了／再開始・設定取得中のHMR破棄を確認 |
| `node scripts/check/checkPaintingImages.cjs <URL>` | 全6条件成功：通常・一部失敗・全失敗（390×844／844×390）・5500ms遅延による期限超過・decode失敗。詳細・達成一回確定・出荷・日誌・終了／再開始、期限後の遅延応答でも代替表示を維持することを確認 |

一時証跡はtmp_painting_artwork、tmp_painting_artwork_failed、tmp_painting_artwork_partial、tmp_card_scene、tmp_result_journal、tmp_painting_imagesなどへ保存し、Gitの追跡対象にしない。

## 全テストと本番ビルド

- 最終ソース変更後の`npm.cmd test`: 381件成功、失敗0。ログはtmp_painting_tests.log。
- `npm.cmd run build`: 成功、162モジュール変換。成果物はdist。
- `git diff --check`: 成功。

初回の全テストはローカルHTTP接続がsandboxでEACCESとなり、devServer.test.jsだけ失敗した。同じコマンドをローカル接続可能な実行環境で再実行し全件成功した。開発サーバーもブラウザーと同じ実行環境で起動し直した。

異常系ドライバーの初期実行では、狭い画面の終了ボタンのrole検索がタイムアウトした。祖先のinert・aria-hiddenと実DOMを調査し、終了ボタンをCSSで特定して操作・再開始できることを確認した。また期限ケースで遅延画像をブラウザーが次の要求に再利用し、一部が正常成功したため「全画像期限超過」の前提が成立しなかった。検証ページの期限モードだけ要求ごとにURLを分け、全要求が5500ms遅延する条件へ修正した。製品側へ検証用分岐は追加していない。

## オーナー検証 PAINT-02-V01

確認バージョン0.66.0。対象はカード・詳細・3D達成／出荷・日誌の画像取得失敗時の表示体験。淡い紙地と小さな画像欠落マークが、失敗した絵画の位置と比率を保って表示される。追加の失敗メッセージは設けない。通常・A01のみ失敗・全画像失敗を比較できる。

`node scripts/review/createPaintingImagesReview.cjs`で生成するtmp_painting_images_review.htmlを開く。初日のロール完了後、条件を選択し「A01 Step2を準備」→A01の「着手」→赤い筆ダイスを選択→「選択ダイスで達成」。カード面から詳細を開ける。「日誌を表示」で合成結果の表紙3枚・サムネイル・詳細・終了を確認する。条件変更と「最初から確認」はページを再読込する。A/B幅切替とブラウザー寸法変更を利用できる。

オーナーへ実物・通常／失敗の比較画像・操作用ページを提示し、「確認しました」との回答後、「操作して受け入れ」として記録することへの明示的なokを得た。PAINT-02-V01は受け入れ完了。追加フィードバック・保留はない。引継ぎ書は終了草案の承認後に更新する。
