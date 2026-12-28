# 検証ツールの利用方法

[分類](../docs/testing/01.strategy.md)、[実行契約](../docs/testing/04.execution_interface.md)、[必要性の記録](../docs/testing/07.test_review.md)を参照する。

## 準備

Node.js 22.12以上、npm依存、隣接../GameWorksOAK/src/lib、Playwrightとブラウザーを用意する。MYPALETTE_PLAYWRIGHT_MODULEはPlaywrightモジュール名または絶対パス。MYPALETTE_BROWSER_CHANNELは既定msedge。既存の依存があれば再インストールしない。

## コマンド

| 目的 | コマンド |
| --- | --- |
| 毎回の外部インタフェース検証 | npm.cmd test |
| 変更ソース内の検証 | npm.cmd run test:changed -- src/game/diceEffectSelection.js |
| 変更時区分の全件 | npm.cmd run test:changed |
| 要求章ごとの検証一式 | npm.cmd run test:spec |
| 実装両区分の全件 | node scripts/test.cjs all |
| 本番buildと全宣言の照合 | npm.cmd run verify -- --full |
| 予定だけ保存 | npm.cmd run verify -- --full --plan |

changedには複数ソースを指定できる。未知ソースは拒否する。inspectはsrcのJS、scriptsのJS/CJS、tests/helpersのJS、public/dataのJSONについて、ソース側から同名テストの存在と宣言を照合する。欠落したテストや新規未対応ソースを全件計画から黙って除外しない。Git差分の自動選定・--base・stale判定は未実装。verifyの既定も全件で、引数は--full/--planだけ。旧scripts/check、--baseline、--manual-resultsは廃止した。通常テストに実clipboard操作や5実機記録のゲートはない。

個別調査はnode --test tests/implementation/<同名>.test.js。changedを含めるときはMYPALETTE_TEST_SECTION=allを設定する。任意のケース選別で当該区分の成功と報告しない。

## 結果と停止

tmp_verification/<実行ID>/のplan.jsonとresult.jsonを照合する。全件入口はtests/result.jsonに各ファイル・区分の実績を保存。各区分のログ、条件ID、所要時間、選択外と未実行の理由を確認する。planの終了0はテスト成功ではない。正常0、失敗1、前提不足2、中断130。

区分のtimeoutは10分。失敗時は後続をnot-runにし、SIGINT/SIGTERMで所有する子プロセスを終了する。Windowsは所有PIDのtaskkill /T /Fを使用する。常用サーバーを停止しない。

実ブラウザーは実行単位で共有する専用空きポート・ブラウザー本体、テストごとの分離context、空HTMLまたは専用本番buildを使う。resources.jsonに実URL、ブラウザー版、起動・終了、cleanupを記録する。ファイル・区分ごとに独立したWorkerを最大16並列で実行する。globals・環境・module cacheは分離し、同じ実行内のViteとブラウザー本体だけを共有する。保存済みデータとブラウザーcontextは共有しない。配信は読取専用。レビュー生成や共有distの更新を並行しない。

## UX確認ページと実機

scripts/reviewの生成器は人が見た目・操作感を確認する補助。生成器のテストは出力名・内容・依存配線・生成JavaScript構文を確認する。生成ページでゲーム一巡を自動再実行することを生成器の保証とはしない。確認ページの手順は各生成器の出力に従う。

createGalleryZoomSafeAreaReviewはリポジトリ内の既存report.jsonと画像を表示する。reportはpassed=true、version/browser、casesを持つ。casesのentry/step/width/height/language/reducedMotion/insetsと対応PNGを用意する。模擬safe area画像は実機確認ではない。

OS共有、Safari、実端末GPU、実clipboardは自動Edge結果と区別して記録する。それらの機能を変更する作業では必要な実機手順を定める。今回のテスト体系の整理だけを理由に、製品の変更がない実機シナリオを毎回反復する義務は設けない。機能成功をデザインの受け入れ承認とは扱わない。

## 毎回実行の費用

期待値は1分以内。準備の共有と隔離Workerで起動費用を減らし、必要な接続検証を省略して合わせない。実測は実行ID・条件・成功/失敗とともに報告する。PCのsleepと重なった時間は通常の費用に算入しない。失敗後は新規Workerを起動せず、既に動いているWorkerの結果を回収して共有ホストを終了する。

固定入力の検証サーバーはファイル監視を無効にする。検証中にソースを編集しない。専用buildや結果の生成を製品の変更として再読み込みしない。入力の自動stale判定は後続スコープであり、最終結果と対象入力は別途照合する。
