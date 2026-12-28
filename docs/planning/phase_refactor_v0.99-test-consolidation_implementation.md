# v0.99.1 テスト整理の実装報告

対象はMP96-01第2スコープ、T01〜T09、およびレビュー指摘R01・R02への修正。Git差分・逆依存からの自動選定とstale判定は第3スコープに残し、MP96-01全体は未完了。

## 実装結果

内部で完結する計算・状態・形式はchanged、他ソース・DOM/Canvas/Worker/通信/保存との引渡し・応答・失敗・中断・解放はalways。同名ファイル内に必要な区分を置く。公開関数という理由だけではalwaysにしない。specは要求章・話題の協働検証であり、長時間シナリオの移動先にしない。

製品JS 169、検証基盤・UX生成器 42、テスト補助 7、公開JSON 3、要求章spec 23の宣言を照合した。製品JS、検証基盤・生成器、補助、公開JSONの4領域すべてについて、欠落・誤対応・重複をinspectで拒否する（R01で補完）。存在だけでは保証とせず、assertion・代替依存・実環境は[対応台帳](../testing/02.source_coverage.md)へ記載した。

| 対象 | 変更内容 |
| --- | --- |
| 同名対応 | controller/service、通知、geometry/orientation、dragPosition、canvasPlacement、cardSceneLayout、初期ダイス、表示設定等の混在を所有ソースへ分割 |
| 必要性 | 旧78checkと集合入口を廃止。ゲーム開始・物理ロール・達成・日末の反復、幅×言語×動作設定×作品の不要な直積を削除 |
| 接続の補完 | 記録画面の日付だけ、scrollBarの計算だけという不足を是正。記録/作品/指標/viewer/scroll、領域provider、再構成のdeck配置受渡しを直接確認 |
| 実環境 | 実DOM/CSSの反転と個体保持、実Threeの画像・Texture・dispose、実Worker通信、実PNG、出荷先への同一Canvas受渡しを短い検証で確認 |
| 画像 | 135PNGの寸法、層の規則、取得・失敗・signal・cache、合成順、着色とhit用pixel、Texture差替え・解放を担当ごとに検証 |
| UX生成器 | ページは維持。生成器の出力先・内容・配線・構文を保証し、各ページ内のゲーム一巡を再テストしない |
| 基盤 | inspect、宣言、予定/実績、空区分・skip/todo・未完了・失敗・cleanupの非成功化。最大16隔離Workerと共有Vite/ブラウザー本体。各contextは分離 |

削除・統合の理由と旧入口の担当対応は[必要性の再点検](../testing/07.test_review.md)、[旧入口台帳](../testing/03.browser_catalog.md)に記録した。旧シナリオ全条件を機械的に保持したとは主張しない。

## v0.99.0の検証記録（修正前）

以下はv0.99.0の実施済み記録。v0.99.1の結果へ読み替えない。

### 毎回実行の1分以内

最終npm.cmd testは起動を含むコマンド全体で **30.07秒**、終了0、全件成功。期待値の60秒以内を満たした。準備の共有・隔離Worker・進捗保存の集約による改善で、テストの省略による短縮ではない。

各Workerはglobals・環境・module cacheを分離する。実行全体のViteとブラウザー本体だけを共有し、ページとbrowser contextは各テストが所有する。完了通知前にesbuild service等の補助プロセスも解放する。ファイル監視はViteの設定合成後に無効化し、生成物による再読み込みを避けた。最終実ホストのwatchDisabled=trueと全resourcesのcleanup=passedを照合した。

### v0.99.0の全件検証

| コマンド・確認 | 結果 | 証跡 |
| --- | --- | --- |
| npm.cmd test | 190ファイル区分・記録済み子ケース450件が成功。コマンド全体30.07秒 | [command-time](../../tmp_verification/frozen-always/command-time.json)、[result](../../tmp_verification/frozen-always/result.json) |
| npm.cmd run verify -- --full | build・全269ファイル区分・子ケース657件が成功。工程全体41.03秒 | [全体result](../../tmp_verification/2026-12-28T00-05-57-198Z-38076/result.json)、[テストresult](../../tmp_verification/2026-12-28T00-05-57-198Z-38076/tests/result.json)、[plan](../../tmp_verification/2026-12-28T00-05-57-198Z-38076/plan.json) |
| 明示changedのCLI | diceEffectSelectionの1ファイルだけを選択して成功。毎回区分・他ソースを実行しない | [result](../../tmp_verification/rework-changed-final/result.json) |
| 宣言・実績・入力 | 現在の全宣言と選択済み区分が一致。全区分成功、最終inputHash一致 | [監査](../../tmp_final_verification_audit.json) |
| 資源・正式データ | 実環境記録33件のcleanup成功、共有ホスト1。project_infoのバイト列はHEADと一致。src/public/dev-dataと共通部の差分なし | [監査](../../tmp_final_verification_audit.json) |

最終プロセス確認でも所有PID 38076と直接の子は0、headless Edgeも0だった（[停止確認](../../tmp_final_process_cleanup.json)）。

区分は「テストファイル内のalwaysまたはchangedのコールバック」を数えたもので、機能の種類数・assertion数ではない。子ケース数もassertion数ではない。異なる実行IDの成功数を累積として比較しない。

Windows、Node v25.6.1、Edge 159.0.4402.55、Playwrightは既存絶対パスを使用。専用loopbackポートと分離context。本番buildは/MyPalette/、配信要求テストは/MyPalette/とpreview base。入力HEADは5ece108c8462a4dbfbbdc411c88ce2383a56a3e3、共通HEADは5c068d64e69a50c584cc384e06987763b27a08d2。未コミット差分を含む最終入力のhashは96682fa079402ddb8b4a0e38368280c755ca315d2911b6656dbb00ec4e3691e8。

## 試行中の失敗と是正

以前の長時間構成は最終結果へ算入していない。再点検後の毎回実行は最初約8分17秒、共有ホスト・8並列で約89秒、16プロセスでも約87秒。隔離Workerにより約43秒まで短縮した試行は補助プロセス解放で1件失敗し、合格とは扱わなかった。完了通知前の解放を是正し、実サービス・準備失敗・未完了・assertion失敗・異常終了・timeout・中断・所有子回収の検証を追加した。

2026-12-27T14-16-04-128Z-12004の全件試行はCardでtimeoutとなり、記録時刻に数時間の隔たりがあった。オーナーからPCのsleepと重なった可能性の申告があり、通常の費用測定から区別した。停止原因を断定せず、失敗記録を残し、単独の再確認成功と最終全件の成功を別に記録する。2026-12-27T23-34-22-593Z-45644は接続テスト不足の是正のため所有ツリーだけを停止し、interruption.jsonを残した。

最終照合では、Viteがinlineのwatch=nullを製品設定と合成すると監視設定が残ることも確認した。設定解決後に無効化し、実ホストの記録と検証用build生成時のreload不在を確認した。中間試行・整形前入力の成功を最終入力の成功には転記していない。

## 制約と後続

模擬Canvasの呼出しは実画素一致、Edgeの寸法再現は実端末・Safari・OS共有・実clipboard成功ではない。今回のテスト整理に製品変更のない5実機条件を一律ゲートとして課さない。製品を変更する次の作業では、その責務に必要な実機検証を定める。機能成功をデザイン承認とは扱わない。

毎回はnpm test、内部はtest:changedの明示ソース、要求章はtest:spec、全件はverify --full。[利用方法](../../scripts/verification.md)と[実行契約](../testing/04.execution_interface.md)を同期した。Git自動選定・逆依存・staleは第3スコープ。隣接共通部は参照専用。終了草案の承認後にだけ引継ぎ保存と終了コミットを行う。


## v0.99.1 レビュー指摘への対応

| 指摘 | 対応と検証 |
| --- | --- |
| R01 | src JS・scripts JS/CJS・tests/helpers JS・public/data JSONをソース側から再帰列挙し、テスト削除・新規未対応・誤対応・重複・JS/CJS同名衝突を拒否。対象外指定は設けない。利用のない旧比較fixture 4JS＋1PNGを削除。独立した一時プロジェクトで検出器の負例を確認 |
| R02 | 冒頭の終了承認・フェーズ状態の重複記述を除去。実際の会話に基づいて取得済み判断を以下へ復元し、終了草案承認とブランチ全体の受け入れを分離。初回依頼IDを付与し、取得したブランチ全体の受け入れ回答を同IDへ記録 |

### 対象テスト

node --test tests/implementation/scripts/lib/sourceTestPlan.test.js（MYPALETTE_TEST_SECTION=all）は両区分成功。実リポジトリの4領域の集合一致と、独立fixtureによる欠落・新規未対応・誤対応・重複の拒否を確認した。欠落テストの確認は製品JS、検証JS、検証CJS、補助JS、公開JSONをそれぞれ対象とした。実行区分がない宣言も拒否する負例を追加し、最終全件でも両区分の成功を確認した。

### v0.99.1 最終検証

| コマンド・確認 | 結果 | 証跡 |
| --- | --- | --- |
| npm.cmd test | 終了0。190区分・記録済み子ケース454件が成功。起動込み34.90秒で1分以内 | [command-time](../../tmp_verification/v0991-final-always/command-time.json)、[result](../../tmp_verification/v0991-final-always/result.json) |
| npm.cmd run verify -- --full | build・全269区分・子ケース661件が成功。工程全体37.62秒 | [全体result](../../tmp_verification/2026-12-28T01-54-36-833Z-28552/result.json)、[テストresult](../../tmp_verification/2026-12-28T01-54-36-833Z-28552/tests/result.json)、[plan](../../tmp_verification/2026-12-28T01-54-36-833Z-28552/plan.json) |
| 宣言・入力・資源 | 全宣言と実績一致、検証前後のinputHash一致。実環境記録33件のcleanup成功、共有ホスト1、watchDisabled=true | [監査](../../tmp_v0991_verification_audit.json) |
| 差分・版 | 製品JS/CSS・素材・正式JSON・保存データ・HTML・Vite設定・共通部の内容差分なし。package/lockは0.99.1で一致。引継ぎ書・レビュー報告は変更していない | [監査](../../tmp_v0991_verification_audit.json) |

Windows、Node v25.6.1、Edge 159.0.4402.55、既存Playwrightを使用。対象HEADはf7e7606462a87711a31e5f0ddedf14ce8d7a9eab、共通HEADは5c068d64e69a50c584cc384e06987763b27a08d2。未コミット修正を含む最終入力hashはa52cb3408d1b9ddd97139878f4852f165cdc633a39bb57c78505d8fedf871a2a。対象テスト成功を全件成功へ読み替えず、v0.99.0の結果とも区別した。

## 受け入れ判断と会話記録（R02）

### 取得済みの判断

以下はこの会話で確認できる事実だけを記録する。過去の依頼には受け入れIDを付けておらず、今回のIDへ遡及して回答があったとは扱わない。

| 会話で確認できる内容 | 記録する判断・対応 |
| --- | --- |
| オーナーが「ソース内に閉じているものは修正時実行、外部とのインタフェースを持つものは毎回実行」と指定 | 分類基準として反映済み。基準の合意を再依頼しない |
| specの章構成・責務を踏まえ、長時間シナリオの移動ではなく重複・過剰を整理するよう指定 | 第2スコープの実装へ反映済み。内容は再点検記録を参照 |
| project_info.jsonに正式URLが必要との指摘 | 正式データを復元し、HEADとのバイト列一致を確認。テスト目的の製品変更はない |
| 「毎回時実行は1分以内が期待」と指定。PCのsleepと重なった可能性を申告 | 1分以内を要求として反映。sleepと重なった可能性のある試行は費用評価と区別。条件付き受け入れの判断とは推測しない |
| v0.99.0の結果と終了草案を提示後、「今回の開発でゲーム側に手を入れている箇所はありますか？」との質問。非変更を回答し、続く「ok」を受領 | 提示済み終了草案の承認として記録・保存・終了コミットを実施した事実を維持。この草案承認は再依頼しない |
| レビュー差し戻し後、v0.99.1の実装フェーズとR01・R02の対象を宣言し、「ok」を受領 | 今回の実装開始への合意。成果物の受け入れ回答へ読み替えない |

### ブランチ全体の受け入れ依頼

| 項目 | 内容 |
| --- | --- |
| 依頼ID | AT-MP96-01-001 |
| 対象ブランチ | refactor/v0.99-test-consolidation |
| 確認バージョン | 0.99.1（package.json/package-lock.jsonと一致） |
| 対象 | ブランチ全体。第2スコープのテスト責務整理・不足補完・不要検証削除・1分以内の毎回実行、およびR01・R02の修正 |
| 提示資料 | 本報告、[再点検記録](../testing/07.test_review.md)、[対応台帳](../testing/02.source_coverage.md)、v0.99.1の検証結果 |
| 過去の判断 | 本IDでの依頼より前には、ブランチ全体を対象とする受け入れ依頼・回答の記録を確認できなかった。v0.99.0の終了草案承認から推測せず、初回依頼を実施した |
| 今回の判断 | 受け入れ。AT-MP96-01-001、対象ブランチ、v0.99.1、R01/R02の対応、起動込み34.9秒と全件成功、実装報告を提示して「このブランチで行った作業を受け入れていただけますか」と依頼し、直後にオーナーから「ok」を受領した |
| 条件 | 今回の受け入れ回答に追加条件・却下の指定はない。元の毎回1分以内という要求は維持し、v0.99.1の34.9秒を確認した |
| 対応付け | 依頼・提示資料・判断・R01/R02への対応を本IDで追跡する。取得済みのブランチ全体の受け入れ、開始合意、v0.99.0の終了草案承認は再依頼しない。修正後のv0.99.1引継ぎ草案の承認は別に扱う |
