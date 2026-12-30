# 検証ツールの利用方法

[分類](../docs/testing/01.strategy.md)、[実行契約](../docs/testing/04.execution_interface.md)を参照する。

## 準備

Node.js 22.12以上、npm 10以上、隣接../GameWorksOAK/src/libを用意し、`npm.cmd ci`でPlaywrightを含む依存を復元する。Playwrightは開発依存で、ゲーム利用者には不要。既存の依存がロックファイルと一致していれば再インストールしない。

ブラウザー本体はnpmモジュールと別に用意する。既定はインストール済みMicrosoft EdgeのStable channel `msedge`を使う。未導入の環境ではEdgeを準備する。Playwright CLIによる`npx.cmd playwright install msedge`も利用できるが、OSの標準インストール先へ配置されるため既存Edgeの置換を伴う。詳細は[Playwright公式のブラウザー準備](https://playwright.dev/docs/browsers#google-chrome--microsoft-edge)を参照する。

別の実行先では、対応するChromium系ブラウザーを用意し、PowerShellで`$env:MYPALETTE_BROWSER_CHANNEL='chrome'`などを指定してから同じコマンドを実行する。Playwright管理のChromiumを選ぶ場合は`npx.cmd playwright install chromium`で用意し、channelを`chromium`にする。実行器は`chromium` APIを使うため、Firefox/WebKitへの切替ではない。実行後は`Remove-Item Env:MYPALETTE_BROWSER_CHANNEL`で解除できる。起動可能なOS環境・ブラウザーと、専用ローカルHTTP/WebSocket接続が必要。企業ポリシー等で起動できない場合は実行環境を確認する。

MYPALETTE_PLAYWRIGHT_MODULEは互換用のモジュール名または絶対パス。未指定はプロジェクトの開発依存を解決し、外部モジュールの個別配置を標準手順にしない。npm testとverifyは、不在・不正APIを起動前にblocked・終了2として記録する。モジュールが正常に利用できた後のブラウザー起動失敗は従来どおりfailed・終了1。予定保存のみではモジュールやブラウザーを起動しない。

## コマンド

| 目的 | コマンド |
| --- | --- |
| 毎回の外部インタフェース検証 | npm.cmd test |
| 変更ソース内の検証 | npm.cmd run test:changed -- src/game/diceEffectSelection.js |
| 変更時区分の全件 | npm.cmd run test:changed |
| 要求章ごとの検証一式 | npm.cmd run test:spec |
| 実装両区分の全件 | node scripts/test.cjs all |
| always全件と変更ファイル自身の内部検証 | npm.cmd run verify |
| 自動選定の予定だけ保存 | npm.cmd run verify -- --plan |
| 本番buildと全宣言の照合 | npm.cmd run verify -- --full |
| 予定だけ保存 | npm.cmd run verify -- --full --plan |
| 保存結果と現在入力を照合 | npm.cmd run verify:check -- tmp_verification/<実行ID>/result.json |

changedには複数ソースを指定できる。未知ソースは拒否する。inspectはsrcのJS、scriptsのJS/CJS、tests/helpersのJS、public/dataのJSONについて同名・同階層のテストを照合し、欠落・誤対応・重複を拒否する。verifyの既定はimplementation/specのalways全件＋変更ソース自身または対応テスト自身のchanged。引数は--full/--planだけ。通常と受け入れ前で同じ選定を使い、固定全件の暫定運用は終了する。調査用の明示入口をalways全件や自動選定の代替にしない。

masterとHEADを解決してmerge-baseを固定し、ブランチ累積・stage・worktree・未追跡をNUL区切りで取得する。空白・日本語パス、削除・renameの旧新パス、同じパスの複数変更層を保存する。変更ソースと同名テスト、テスト自身だけを直接照合し、選んだ区分全体を実行する。ソースと同名テストをともに削除した場合は削除済みとして記録する。renameは旧新パスごとに照合し、残存する新しい対応を選ぶ。対応欠落・未分類・不正宣言・競合・Git取得失敗・ゲーム側の基準不明は--fullでもblocked。

外部との接続はalways全件が担う。bがaをimportしていても、aだけの変更ではbのchangedは追加しない。CSS・素材・設定・共通部の変更から他ファイルのchangedを増やさず、設定や公開JSON自身に同名対応があればそれだけを選ぶ。要求テストもalways/changedの2区分で扱い、alwaysは毎回全件、changedはテスト自身の変更時に実行する。要求全件の明示入口はtest:specと--full。

filesは既存の任意関連情報として保持し、パスの宣言検査は続けるが選定条件には使わない。空でも不足とはしない。依存解析、基準側コードの読込み、逆依存探索、影響不明による全件化は行わない。変更の影響把握、検証の十分性判断、必要な追加検証は実装者の責務とする。

共通部はHEAD・index・ローカル変更・内容ハッシュを結果失効のために記録する。ゲーム側changedの選定には使わず、共通部のmasterや保存基準コミットを必要としない。選定拡大専用のdev-data/verification.jsonは撤去した。状態を取得できなければblocked。

docs（phase成果物を含む）とREADME/LICENSEは明示的な非実行対象、dist/tmp_/dev_は生成物として分類する。これらとnode_modulesのうち.gitignoreで除外されたものは変更集合に入らず、追跡されたものは入力照合に含む。内容を読んでコメントだけ等の省略特例は設けない。分類だけで無関係なchangedを追加しない。

個別調査はnode --test tests/implementation/<同名>.test.js。changedを含めるときはMYPALETTE_TEST_SECTION=allを設定する。任意のケース選別で当該区分の成功と報告しない。

## 結果と停止

tmp_verification/<実行ID>/のschemaVersion 2のplan.jsonとresult.jsonを照合する。基準、変更集合、index/内容/共通部/環境、分類、選定経路、条件ID、command配列、時刻、所要時間、選択外と未実行の理由を確認する。tests/result.jsonの区分実績は内部schemaVersion 1。planの終了0はテスト成功ではない。正常0、失敗1、前提不足・入力失効2、中断130。保存失敗や不完全なreportを成功にしない。

実行前後に入力を再取得し、変更や再取得失敗をstaleにする。originalStatusと工程・ケースの失敗情報は保持する。結果を利用する直前にも、同じPlaywright/ブラウザー環境でverify:checkを実行する。freshかつpassedだけ終了0。終了後の編集、stage変更、HEAD/master参照更新、共通部、Node/依存版/選定環境、Edge実行ファイル更新を過去の成功へ流用しない。plannedやrunningはfreshでも合格ではない。実装報告等の追記も入力を変えるため、最終編集後に再実行する。

現在の宣言には変更前比較・物理端末証跡を必須責務とする区分はなく、一律の実機ゲートは追加しない。そうした責務を加える呼出し側はrunFullVerificationのevidenceRequirementsにunit（testFile#section）/conditionId/kind（comparisonまたはdevice）を与え、evidenceへstatus/base/head/inputHash/environmentと同じ識別子を対応させる。選定済み責務だけ照合し、不足・重複・入力不一致をblocked、comparisonのbaselineCommitが基準と異なる場合やHEAD自身の場合も非成功にする。未登録unitや条件の誤りを無視しない。

区分のtimeoutは10分。失敗時は後続をnot-runにし、SIGINT/SIGTERMで所有する子プロセスを終了する。Windowsは所有PIDのtaskkill /T /Fを使用する。常用サーバーを停止しない。

実ブラウザーは実行単位で共有する専用空きポート・ブラウザー本体、テストごとの分離context、空HTMLまたは専用本番buildを使う。resources.jsonに実URL、ブラウザー版、起動・終了、cleanupを記録する。ファイル・区分ごとに独立したWorkerを最大16並列で実行する。globals・環境・module cacheは分離し、同じ実行内のViteとブラウザー本体だけを共有する。保存済みデータとブラウザーcontextは共有しない。配信は読取専用。レビュー生成や共有distの更新を並行しない。

npm testとverifyの既定並列数は`os.availableParallelism()`に追随し、下限1・上限16。tests/result.json（npm testでは出力直下のresult.json）のenvironmentへCPUモデル、availableParallelism、設定concurrency、実行中区分数の最大peakConcurrencyを記録する。実行時間durationMsも保存する。内部APIの明示並列数1〜16は維持する。

## UX確認ページと実機

scripts/reviewの生成器は人が見た目・操作感を確認する補助。生成器のテストは出力名・内容・依存配線・生成JavaScript構文を確認する。生成ページでゲーム一巡を自動再実行することを生成器の保証とはしない。確認ページの手順は各生成器の出力に従う。

createGalleryZoomSafeAreaReviewはリポジトリ内の既存report.jsonと画像を表示する。reportはpassed=true、version/browser、casesを持つ。casesのentry/step/width/height/language/reducedMotion/insetsと対応PNGを用意する。模擬safe area画像は実機確認ではない。

OS共有、Safari、実端末GPU、実clipboardは自動Edge結果と区別して記録する。それらの機能を変更する作業では必要な実機手順を定める。製品の変更がない実機シナリオを毎回反復する義務は設けない。機能成功をデザインの受け入れ承認とは扱わない。

## 毎回実行の費用

期待値は1分以内。準備の共有と隔離Workerで起動費用を減らし、必要な接続検証を省略して合わせない。実測は実行ID・条件・成功/失敗とともに報告する。PCのsleepと重なった時間は通常の費用に算入しない。失敗後は新規Workerを起動せず、既に動いているWorkerの結果を回収して共有ホストを終了する。

固定入力の検証サーバーはファイル監視を無効にする。検証中にソースを編集しない。専用buildや結果の生成を製品の変更として再読み込みしない。最終結果と対象入力は別途照合する。
