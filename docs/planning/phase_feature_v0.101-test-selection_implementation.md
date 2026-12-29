# v0.101.0 Git差分によるテスト自動選定 実装報告

## 対象と変更

- 対象ブランチ: feature/v0.101-test-selection。受け入れ依頼ID: MP96-01-v0101-acceptance。
- package.json/package-lock.jsonを0.101.0へ更新した。ゲーム機能・見た目・要求文書・GameWorksOAKは変更していない。
- A01: gitChanges.jsでmasterの解決値、merge-base、HEAD、累積/stage/worktree/untracked、NUL区切り、削除/rename旧新パス、競合と取得失敗を扱う。indexと全追跡/未追跡ファイル内容も記録する。基準側blobはcat-file --batchで取得する。
- A02: testSelection.jsで静的import/export、解決可能なdynamic import、require、URL/Worker、CSS import/url、公開素材を逆依存へ合成する。現行と基準側の辺、宣言files、要求テストを合わせ、循環を有限に解決する。/assetsのCSS絶対パスとブラウザー内相対importも扱う。未分類・不正宣言・同名対応の欠落はblocked、解析が検出した未解決依存等は理由付き全件。依存の完全な推定や宣言の網羅性を保証しない。
- 共通部の基準はゲームのmerge-base側のdev-data/verification.jsonに記録したコミットを使う。共通部のHEAD・差分・index・内容を収集する。基準が記録されていない移行中や共通基準が取得できない場合は全件。共通部の状態取得失敗はblocked。作業ツリーの設定で過去の基準をすり替えない。今回記録した共通版は5c068d64e69a50c584cc384e06987763b27a08d2。
- filesの基準を作成契約へ記載し、構築素材名・列挙・生成器の埋込み先・外部パッケージ取得・本番配信の宣言を補った。静的に得られる辺は重複手書きせず、source/test自身の自動登録を維持する。
- A03: verify既定をimplementation always全件＋影響するchanged/specへ変更した。--fullと--planも同じ分類・対応検査を使う。選定済みの全区分計画を既存Worker実行器へ渡し、不完全/重複/不正な計画は拒否する。test:changed/test:spec/test.cjs allは調査用として維持する。区分はalways/changedだけ。
- A04/A05: 親plan/resultをschemaVersion 2とし、基準・変更層・入力・理由・条件ID・command配列・環境・時刻・時間・未実行を保存する。Worker内部schemaVersion 1と資源所有/cleanup/実績照合は継続する。保存失敗・中断・前提不足・失敗を成功にしない。
- 実行前後とverify:checkで内容/index/HEAD/master参照/共通部/Node・依存・ブラウザー環境を照合する。途中変更はstale、元の失敗工程とoriginalStatusは残す。終了後に編集したpassedを流用しない。
- 比較/実機を責務として選ぶ呼出し側向けにunit/conditionId/kindと入力/基準/環境を照合する。証跡不足・重複・誤対応・自己比較をblockedにする。現行のテストに一律の実機ゲートは追加しない。
- A06: 一時Gitの独立期待値、空差分/累積/削除/rename/競合/日本語空白パス、逆依存/Worker/CSS/素材/旧依存/循環、全件包含、異常系、実行中/後の失効を検証した。開発手順・作業フロー・方針・作成契約・実行契約・台帳・利用方法を同期した。

## 実装開始時の実測と調査

環境はWindows、Node v25.6.1、既存npm依存、外部Playwright、msedge。外部PlaywrightはC:/Users/tioak/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwrightをMYPALETTE_PLAYWRIGHT_MODULEへ指定した。再インストール・依存追加は行っていない。

| コマンド | 実行ID | 結果 |
| --- | --- | --- |
| npm.cmd test（環境未指定） | 2026-12-28T11-52-10-982Z-29884-tests | Playwright不在でfailed/exit 1。既知のMP100-01の扱いを再現 |
| npm.cmd run verify -- --full（環境未指定） | 2026-12-28T11-52-20-302Z-53472 | Playwright不在でblocked/exit 2。build前に停止 |
| npm.cmd test（外部Playwright、sandbox内） | 2026-12-28T11-53-24-059Z-45060-tests | Edge起動が権限制限で失敗。製品assertion未実行 |
| npm.cmd test（外部Playwright、sandbox外） | 2026-12-28T11-53-49-868Z-53748-tests | 190区分passed、約25.59秒、cleanup passed |
| npm.cmd run verify -- --full（同上） | 2026-12-28T11-54-26-872Z-16220 | passed、約36.12秒 |

初回の実装コード変更前に計測した。最後の2件はバージョン設定だけ0.101.0へ更新した入力。既知の並列時間依存失敗はこの各1回では再現せず、安定性・区分整理の独立修正は加えなかった。MP100-01全体の完了とは扱わない。

## 検証

新規Git/選定処理、選定済み計画、既定引数、証跡について失敗するテストを先に実行し、実装後の成功を確認した。変更処理の対象テスト群49件成功、その後の追加ケースも個別成功。実際の一時Gitプロジェクトでは、選定から期待値を生成せず、累積leaf変更に対して独立に指定した7区分を確認し、全件8区分との包含を確認した。

| コマンド | 実行ID | 実測結果 |
| --- | --- | --- |
| npm.cmd test | 2026-12-28T12-19-19-698Z-14192-tests | 192区分passed、約44.21秒、cleanup passed |
| npm.cmd run test:changed -- scripts/lib/fullVerification.js scripts/lib/sourceTestRunner.js scripts/lib/verificationEvidence.js scripts/lib/verificationOptions.cjs scripts/lib/gitChanges.js scripts/lib/testSelection.js scripts/checkVerification.cjs | 2026-12-28T12-20-18-870Z-19124-tests | 対象に存在するchanged 3区分passed、約0.52秒、cleanup passed |
| npm.cmd run verify -- --full | 2026-12-28T12-20-29-044Z-53956 | buildと273区分passed、約66.00秒。prerequisite/build/source-testsすべてpassed |
| npm.cmd run verify:check -- tmp_verification/2026-12-28T12-20-29-044Z-53956/result.json | 同上 | fresh: true、passed/exit 0（CSS回帰修正・本報告追記前） |
| MYPALETTE_TEST_SECTION=changedでtestSelection.test.jsをnode --test | 個別実行 | CSS /assetsの回帰を含む7ケース＋親1件がpassed（上記全件実行後の修正） |

全件実行後、計画に残った不要なCSS絶対URLのfallbackを発見し、回帰テストの失敗→修正→成功を確認した。したがって上の全件結果を修正後の最終入力の合格として流用しない。

本報告保存後、npm test（2026-12-28T12-24-20-166Z-32904-tests）は192区分/約44.39秒、変更ソースchanged（2026-12-28T12-25-20-730Z-51072-tests）は3区分/約0.54秒でそれぞれpassed、cleanup passed。通常verify（2026-12-28T12-25-33-822Z-55732）は273区分/約58.15秒でpassed。CLI --plan（2026-12-28T12-26-43-609Z-7440）はplanned/exit 0、通常実行との選定と入力ハッシュは一致。本番buildは成功（Vite約3.28秒）。

全件の最終照合の初回（v0101-final-full-20261228）は、呼出し側のnode --input-type=moduleがWorkerへ継承され、Node起動条件エラーでfailedになった。製品assertion成功とは扱わず、元のresultを保持した。起動フラグを持たないnode tmp_v0101_final_verify.mjsからrunFullVerification({full:true, output: 絶対パス})を呼び直し（verify --fullと同じ実装）、v0101-final-full-20261228-2では273区分passed、約59.28秒、cleanup passed。verify:checkはfresh/passed、CLI --plan（2026-12-28T12-30-09-591Z-15532）との選定・入力ハッシュも一致した。[result.json](../../tmp_verification/v0101-final-full-20261228-2/result.json)、[plan.json](../../tmp_verification/v0101-final-full-20261228-2/plan.json)に記録している。

最終コマンドのログはtmp_v0101_final_test.log、tmp_v0101_final_changed.log、tmp_v0101_normal.log、tmp_v0101_plan.log、tmp_v0101_build.logに保存する。別実行IDの成功数を累積せず、それぞれのresult.jsonで判断する。結果・ログはGit管理外の一時成果物であり、終了時の引継ぎでは保存された報告とチャット上の実測値を使用する。

## 制限と受け入れ対象

- 予定と一致する247宣言（implementation 224、spec 23）、implementation always 192/changed 58。ファイルの存在数を保証の網羅率とは扱わない。
- 今回の基準コミットには共通版の記録がなく、package/configも累積変更されているため通常verifyも全件へ広がる。マージ後の新しい作業では記録された共通版を基準に選定する。独立一時Gitでは部分選定を確認している。
- 同名ソースとテスト自身は自動登録され、解析できる依存を加える。filesは追加の依存情報であり、省略・空配列だけでは不足ではない。解析が検出した未解決依存や、把握した関係から変更パスの対応先に到達できない場合は全件へ広げる。すべての動的依存の検出やfilesの網羅性証明は行わない。未分類・同名対応の欠落・不正宣言は拒否する。
- ブラウザー検証は自動Edge。Safari、OS共有、実端末GPU、実clipboardの新たな成功は主張しない。今回はゲーム機能を変更していない。
- npm testのPlaywright不在時exit 1、並列時間依存問題、always/changed全体整理等のMP100-01の残作業は維持する。バックログ項目の削除は行わない。
- GameWorksOAKの作業ツリーは変更していない。保存済み設定の変更はなく、実行器のcleanupを確認する。

受け入れ対象は、このブランチの自動選定・失効照合・宣言補完・手順同期の全体。利用者向けUIやエラー文言の追加はない。開発コマンドのverify既定、blocked/staleの結果とverify:checkが変更点である。

## オーナー確認と責務分担の明確化

受け入れ依頼MP96-01-v0101-acceptanceへの質問で、自動選定と依存宣言の責務を説明した。当初の「確定できなければ必ず全件」という説明は、実装が検出できる範囲を超えるため訂正した。同名ソースとテストの対応は追加filesなしで確定する。追加filesは宣言として採用するが、網羅性を自動証明するものではない。

オーナーは「実装時に影響を把握して検証するのは実装者の責務であり、自動テストの責務ではない」と指定し、次の責務分担に合意した。

- 自動選定: 同名対応・解析できる依存関係・明示filesに基づいて選定し、選んだ区分を確実に実行する。
- 実装者: 変更の影響を把握し、自動選定で足りるか判断して必要な検証を追加する。
- filesが空であることや網羅性を証明できないこと自体を不備とせず、宣言を完全にするための追加実装は行わない。

「それでよいです」はこの責務分担への合意として記録する。ブランチ全体の受け入れとは区別する。今回の継続作業では、計画書・テスト方針・作成契約・実行契約・作業フロー・利用方法・本報告の説明を同期し、ソースとテストの追加変更は行っていない。終了草案の差し戻しではないためバージョンは0.101.0を維持する。

文書同期後の再検証結果を以下に記録する。ログは[tmp_v0101_responsibility_test.log](../../tmp_v0101_responsibility_test.log)、[tmp_v0101_responsibility_full.log](../../tmp_v0101_responsibility_full.log)、[tmp_v0101_responsibility_build.log](../../tmp_v0101_responsibility_build.log)に保存した。

| コマンド | 実行ID | 結果 |
| --- | --- | --- |
| npm.cmd test | 2026-12-29T07-35-06-391Z-5508-tests | always 192区分passed、約45.90秒、cleanup passed |
| npm.cmd run verify -- --full | 2026-12-29T07-36-06-456Z-53188 | 273区分passed、約53.29秒。prerequisite/build/source-testsすべてpassed、cleanup passed |
| npm.cmd run build | tmp_v0101_responsibility_build.log | exit 0、Vite約2.32秒 |
| npm.cmd run verify:check -- tmp_verification/2026-12-29T07-36-06-456Z-53188/result.json | 上記全件実行 | passed/exit 0、fresh: true（本結果・受け入れ記録の追記前） |

v0.101.0の上記結果と責務分担を反映した内容を再提示し、「このブランチで行った作業を受け入れていただけますか」へのオーナーの「ok」を受領した。MP96-01-v0101-acceptanceについてブランチ全体を受け入れ済みと記録する。未対応の受け入れフィードバックはない。

本追記は検証結果・受け入れ判断の記録のみで、製品・検証コードは変更していない。本追記や後続の引継ぎ保存・index/HEAD変更でも入力は変わるため、追記前のfreshを現在入力へ流用しない。必要な結果利用時には再実行・再照合する。次フェーズをレビューとする引継ぎ草案を提示し、オーナーの「ok」で承認を得た。承認草案と同じ内容を引継ぎ書へ保存し、変更一式を実装フェーズの終了コミット対象とする。
