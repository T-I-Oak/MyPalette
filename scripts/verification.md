# 検証ツールの利用方法

[分類](../docs/testing/01.strategy.md)、[実行契約](../docs/testing/04.execution_interface.md)を参照する。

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
| 毎回のalwaysと累積差分の影響検証 | npm.cmd run verify |
| 自動選定の予定だけ保存 | npm.cmd run verify -- --plan |
| 本番buildと全宣言の照合 | npm.cmd run verify -- --full |
| 予定だけ保存 | npm.cmd run verify -- --full --plan |
| 保存結果と現在入力を照合 | npm.cmd run verify:check -- tmp_verification/<実行ID>/result.json |

changedには複数ソースを指定できる。未知ソースは拒否する。inspectはsrcのJS、scriptsのJS/CJS、tests/helpersのJS、public/dataのJSONについて、ソース側から同名テストの存在と宣言を照合する。欠落したテストや新規未対応ソースを全件計画から黙って除外しない。verifyの既定はimplementation always全件＋累積Git差分で影響するchangedとspecの宣言区分。引数は--full/--planだけ。通常と受け入れ前で同じ選定を使い、固定全件の暫定運用は終了する。調査用の明示入口を自動選定成功やalwaysの代替にしない。

masterとHEADを解決してmerge-baseを固定し、ブランチ累積・stage・worktree・未追跡をNUL区切りで取得する。削除とrenameの旧新パス、同じパスの変更層を保存する。基準側と現行の静的依存、Worker、CSS、素材、filesを逆にたどる。未分類、同名対応の欠落、不正宣言、競合、Git取得失敗、ゲーム側の基準不明はblocked。設定・HTML・公開設定の変更、解析が検出した未解決依存、把握した関係から変更パスの対応先に到達できない場合は理由を残して全件へ広げる。共通部はHEAD/変更状態を取得し、基準不明は関連影響を全件へ、状態取得失敗はblocked。--fullも分類検査を通す。

同名ソースとテスト自身は自動登録する。filesは追加の依存情報であり、空でもそれだけでは不足ではない。解析と宣言が扱う関係の完全性は保証しない。特にすべての動的資源名を未解決として検出するわけではなく、追加filesが依存全体を覆うかも自動検証しない。変更の影響把握、自動選定で検証が足りるかの判断、必要な追加検証は実装者の責務とする。

共通部の基準はゲームのmerge-baseに保存されたdev-data/verification.json（schemaVersion: 1、commonBase: 共通部コミットID）を使う。作業ツリーの設定で基準をすり替えない。共通部のmasterが進んだ場合も、保存された共通基準からの累積差分を判定する。設定が基準コミットにない移行中や、共通基準のコミットを参照できない場合は理由付き全件。検証済みの共通版へ基準を更新するときは設定変更として全件検証し、レビュー後にマージする。v0.101の移行ブランチ自身は基準側にこの設定がないため全件へ広げる。

docs（phase成果物を含む）とREADME/LICENSEは明示的な非実行対象、dist/tmp_/dev_は生成物として分類する。通常これらの生成物とnode_modulesは.gitignoreにより変更集合から除外される。追跡されたものは入力照合に含む。ソース内容を読んでコメントだけ等の省略特例は設けない。構築名・列挙ディレクトリ・協働・生成器の埋込み経路の宣言基準は[作成契約](../docs/testing/06.test_authoring.md#filesと自動選定)を参照する。

個別調査はnode --test tests/implementation/<同名>.test.js。changedを含めるときはMYPALETTE_TEST_SECTION=allを設定する。任意のケース選別で当該区分の成功と報告しない。

## 結果と停止

tmp_verification/<実行ID>/のschemaVersion 2のplan.jsonとresult.jsonを照合する。基準、変更集合、index/内容/共通部/環境、分類、選定経路、条件ID、command配列、時刻、所要時間、選択外と未実行の理由を確認する。tests/result.jsonの区分実績は内部schemaVersion 1。planの終了0はテスト成功ではない。正常0、失敗1、前提不足・入力失効2、中断130。保存失敗や不完全なreportを成功にしない。

実行前後に入力を再取得し、変更や再取得失敗をstaleにする。originalStatusと工程・ケースの失敗情報は保持する。結果を利用する直前にも、同じPlaywright/ブラウザー環境でverify:checkを実行する。freshかつpassedだけ終了0。終了後の編集、stage変更、HEAD/master参照更新、共通部、Node/依存版/選定環境、Edge実行ファイル更新を過去の成功へ流用しない。plannedやrunningはfreshでも合格ではない。実装報告等の追記も入力を変えるため、最終編集後に再実行する。

現在の宣言には変更前比較・物理端末証跡を必須責務とする区分はなく、一律の実機ゲートは追加しない。そうした責務を加える呼出し側はrunFullVerificationのevidenceRequirementsにunit（testFile#section）/conditionId/kind（comparisonまたはdevice）を与え、evidenceへstatus/base/head/inputHash/environmentと同じ識別子を対応させる。選定済み責務だけ照合し、不足・重複・入力不一致をblocked、comparisonのbaselineCommitが基準と異なる場合やHEAD自身の場合も非成功にする。未登録unitや条件の誤りを無視しない。

区分のtimeoutは10分。失敗時は後続をnot-runにし、SIGINT/SIGTERMで所有する子プロセスを終了する。Windowsは所有PIDのtaskkill /T /Fを使用する。常用サーバーを停止しない。

実ブラウザーは実行単位で共有する専用空きポート・ブラウザー本体、テストごとの分離context、空HTMLまたは専用本番buildを使う。resources.jsonに実URL、ブラウザー版、起動・終了、cleanupを記録する。ファイル・区分ごとに独立したWorkerを最大16並列で実行する。globals・環境・module cacheは分離し、同じ実行内のViteとブラウザー本体だけを共有する。保存済みデータとブラウザーcontextは共有しない。配信は読取専用。レビュー生成や共有distの更新を並行しない。

## UX確認ページと実機

scripts/reviewの生成器は人が見た目・操作感を確認する補助。生成器のテストは出力名・内容・依存配線・生成JavaScript構文を確認する。生成ページでゲーム一巡を自動再実行することを生成器の保証とはしない。確認ページの手順は各生成器の出力に従う。

createGalleryZoomSafeAreaReviewはリポジトリ内の既存report.jsonと画像を表示する。reportはpassed=true、version/browser、casesを持つ。casesのentry/step/width/height/language/reducedMotion/insetsと対応PNGを用意する。模擬safe area画像は実機確認ではない。

OS共有、Safari、実端末GPU、実clipboardは自動Edge結果と区別して記録する。それらの機能を変更する作業では必要な実機手順を定める。製品の変更がない実機シナリオを毎回反復する義務は設けない。機能成功をデザインの受け入れ承認とは扱わない。

## 毎回実行の費用

期待値は1分以内。準備の共有と隔離Workerで起動費用を減らし、必要な接続検証を省略して合わせない。実測は実行ID・条件・成功/失敗とともに報告する。PCのsleepと重なった時間は通常の費用に算入しない。失敗後は新規Workerを起動せず、既に動いているWorkerの結果を回収して共有ホストを終了する。

固定入力の検証サーバーはファイル監視を無効にする。検証中にソースを編集しない。専用buildや結果の生成を製品の変更として再読み込みしない。最終結果と対象入力は別途照合する。
