# 評価用簡易画面の廃止 実装報告

## 計画との対応

- 対象はMP40-11の簡易画面廃止とMP40-14の旧ダイス一覧生成停止。package.json・package-lock.jsonを0.62.0に更新。
- `mountGame`を正式presentation必須へ変更。省略・nullはGameとDOMの生成前に拒否する。manualRolls・manualDayStart・manualRecycle・manualDayEndを常時有効にした。
- GameChoice／showModal、候補のチェック一覧、情報タブ、旧ログ表示、手動翌日開始、旧所持ダイス一覧・面アイコン生成を除去。正式情報表示、ダイスリスト・候補、パレット操作、ストック取得、手札返却・適用へ接続する。
- 正式画面に必要な手札・場札の操作DOM、ストックのグレード表示、仕事終了、演出失敗通知を維持。layoutPresentationとpalettePresentationから旧DOMを受け取って破棄する処理を除去。
- 簡易画面専用のareaTransitions.jsを廃止。詳細参照に使う全領域の所属取得だけをcardLocations.jsへ移した。汎用src/ui/areaTransitionは変更なし。
- 詳細はゲームルート直下へ統一し、旧dialog内ホストの互換経路を除去。閲覧Stepの引継ぎ・背景inertの復元を維持。
- gameCardActionsのanimated引数を廃止。正式画面の通常設定はbeginAchievement、動きを減らす設定は同期achieveを使う。エンジンの同期抽選・再構成APIは変更なし。
- 実装仕様09・11・14・15・17・18・19と検証手順を更新。要求仕様は変更なし。バックログの対象項目は残し、実装内容を追記。削除判断はレビュー承認で行う。

## 検証の移行

| 従来の検証 | 移行先・終了理由 |
| --- | --- |
| view.test.jsのpresentationなし進行 | 正式presentationの初期化・物理ロール・着手・日末・終了・破棄テスト。省略時の拒否テストを追加 |
| 評価用表示の手札ステップ適用 | 既存の正式presentation適用テストとcheckHandStep。通常／詳細、連続要求・古い操作の拒否を確認 |
| areaTransitions.test.jsの画面外移動・リサイクル経路検出 | 簡易画面固有の移動契約を廃止したため終了。全領域の所属はcardLocations.test.jsで確認。正式移動は既存cardScene等のテストとブラウザー検証 |
| 旧ダイスDOM・アイコン | view.test.jsでpresentationへ渡す直前に旧DOMがないことを各描画で検査し、旧面アイコン生成の代替を呼ぶと失敗する構成で検証。ソースから生成関数とimportも除去 |
| checkEffectGameConnectionの簡易画面・モーダル操作 | 正式レイアウトとダイスリスト・PaletteEffectConfirm、翌日自動開始へ移行。新しい正式fixtureでバージョンも初期化 |
| checkHandArea／checkLargePaletteのGameChoice操作 | 正式リストの未消費行とパレットの確定ボタンへ移行 |
| checkCardDetailのdialog内詳細 | 廃止に伴い終了。ゲームルート直下で繰り返し開閉・低い画面・Step同期・操作前close・inert復元・キーボード遮断を確認 |
| diceListReviewFixtureの旧タブによる強制再描画 | 正式presentation.animateが受け取るrenderを検証側で保持して使用。製品へ検証APIを追加しない。関連fixtureと確認スクリプトの呼出しを更新 |

## 自動検証

Playwrightは同梱runtimeの`C:/Users/tioak/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`を環境変数MYPALETTE_PLAYWRIGHT_MODULEで指定。ブラウザーはEdge headless。開発URLは`http://127.0.0.1:3001/MyPalette/`。

| コマンド・条件 | 結果 |
| --- | --- |
| `node --test tests/implementation/game/view.test.js tests/implementation/game/gameCardActions.test.js tests/implementation/game/cardLocations.test.js` | 30件成功。通常・動きを減らす設定の達成、選択拒否、演出・復旧・破棄を確認 |
| `npm.cmd test` | 最終340件成功、失敗0。初回はローカルHTTP接続のEACCESでdevServer.test.jsのみ失敗。同じテストをサンドボックス制限外で再実行して全件成功。製品不具合ではない |
| `npm.cmd run build` | 成功、150 modules。最終成果物のログはtmp_v062_build.log |
| `git diff --check`、変更JS/CJSの`node --check` | 成功 |
| `node scripts/check/checkCardDetail.cjs <開発URL>` | 成功 |
| `node scripts/check/checkEffectGameConnection.cjs <開発URL>` | 成功。非同期通知中の正式選択、複数効果、特殊面・予約・翌日・対象不足・対象なし・破棄 |
| `node scripts/check/checkDiceAcquisition.cjs <開発URL>` | 成功。通常／動きを減らす、候補6面、参照、A/B・狭幅、連続・永続・一時・混在・達成時の獲得とロール |
| `node scripts/check/tmp_checkHandArea.cjs <開発URL>` | 成功。既知の独自入口初期化を一時コピーのみで補う。手札0/4/6枚、重なり、詳細、Step同期、A/B・狭幅、達成・リロール・面変更・使用済み化・再利用・獲得・日末 |
| `node scripts/check/tmp_checkStockAcquisition.cjs <開発URL>` | 成功。同じく一時コピーで初期化。B自動展開、連続取得・補充・手札交換と日末 |
| `MYPALETTE_VERIFY_DIST=1 node scripts/check/tmp_checkFormalStartup.cjs <開発URL>` | 成功。既存checkProductionStartupの正式入口部分を一時コピーで実行。v0.62.0、A/B、設定取得失敗と再試行、初日・翌日・終了・タイトル復帰・再開始。後半の固定3000番の開発者入口検査は実行範囲から除外 |
| `node scripts/check/checkDiceEffectSelection.cjs <開発URL>` | 成功。通常／動きを減らす、5効果のパレット／リスト同期、個数超過・不足・解除、A/B・390×844・844×390、連続・対象なし・指定数不足・達成時、結果の面・消費状態と権利数を確認 |
| `node scripts/check/checkHandStep.cjs <開発URL>` | 成功。通常／動きを減らす、Step0〜2、プレイ時／達成時、通常／詳細適用、同一Step・連続・手札1枚・対象なし・前後ロール、A/B・390px・多枚数。文字切れ0 |
| `node scripts/check/tmp_checkLargePalette.cjs <開発URL> 13` | 成功。13個の獲得・ロール・倍率維持・選択・リロール・狭幅の使用済み化。20・30個のブラウザー検証は未実行。全テスト内のlargePalette.test.jsでは13・20・30個を確認 |

### 失敗調査と限界

- 確認ページの旧タブ再描画に依存していた初回の獲得検証はreviewRefreshがnullになり失敗。共通fixtureを正式renderコールバックへ移して再生成し、再実行成功。初回の効果選択も同じfixture依存で確定ボタン待機timeoutとなり、修正後に再実行した。
- 手札検証の移行時、リストの消費済みクラスをstate-usedとしていたため使用済み行を選んで確定不能になった。正式クラスstate-consumedへ修正し、手札と通知接続・多ダイス検証を統一した。手札は再実行成功。
- 既知の独自入口のバージョン初期化問題は、既存の恒久スクリプトを今回まとめて修正せず一時コピーで補った。VERIFY-01／02は未解決のまま範囲外。
- 多ダイス13個の初回は既存の旧ボタン名「1つの画材を更新する」の待機でtimeout。製品は正式の「1個リロール」を表示しており、初期化に加えボタン名も一時コピーだけで合わせて再実行する。その次の実行では既存ドライバーが達成可能時のリロール確認を操作せず背面の着手待機でtimeout。一時コピーだけで「リロールする」を操作するよう補って、13個の全経路が成功した。恒久変更は旧モーダル操作の解消に限定。
- ブラウザー自動検証はSafari実機や見やすさ・使い勝手のオーナー判断を代替しない。390px幅の手札適用画像も確認した。
- 保存済みカード設定と共通リポジトリは変更していない。

## オーナー検証

当初提示した以下の4項目は、確認依頼の取り下げをオーナーが了承した。新しい操作仕様や外観変更はなく、列挙した機能は上記の自動検証で確認できているため、追加のオーナー検証を必須としない。オーナーが実操作で確認済みという意味には扱わず、保留項目としてバックログへ追加しない。

| ID | 当初の確認内容 | 対応 |
| --- | --- | --- |
| MP40-11-V01 | 正式入口の開始・着手・詳細・日末・翌日 | 確認依頼を取り下げ。正式入口・手札・詳細の自動検証で確認 |
| MP40-14-V01 | 連続候補獲得・面参照・獲得ロール | 確認依頼を取り下げ。checkDiceAcquisitionで確認 |
| MP40-11-V02 | パレット／リストの効果選択・同期・確定 | 確認依頼を取り下げ。checkDiceEffectSelectionで確認 |
| MP40-11-V03 | 通常／詳細からのステップ適用 | 確認依頼を取り下げ。checkHandStepで確認 |

オーナーの「何を確認してほしいのか、テストで保証できていないのか」という指摘に対し、AIが見た目・操作感の依頼と機能検証の区別を説明し、依頼範囲が広すぎたため4項目を取り下げると回答。オーナーの「okです。」で了承を得た。未対応の機能フィードバックはない。

## 作業用サーバーと成果物

3000番は既存プロセスが使用中だったため変更せず、今回の検証サーバーを3001番で起動した。終了草案前に停止し、Get-NetTCPConnectionで3001番に待受プロセスがないことを確認した。承認済みの草案と同じ内容で引継ぎ書を保存した。終了コミット前の追加指示に基づき、ICON-01（アイコン説明のクリック固定を廃止し、ホバー中・押している間に表示する要望）をバックログへ追加した。今回は登録のみで実装しない。
