# v0.97 DOMヘルパー共通化 実装報告

## 対象と実装

- ブランチ: `refactor/v0.97-dom-helpers`、確認バージョン: `0.97.0`。
- MP90-01を対象に、ui/dom.jsのcreateElementへ任意テキストを追加し、createButtonへボタン生成を集約した。
- game/view、editor、evaluationEditor、cardIcons、game/diceListを共通処理へ接続した。画面固有の質感・翻訳・aria-labelは利用側で維持した。
- 一般のcreateElementではtabIndexを設定しない。既存利用者による属性設定を維持し、対象画面の要素ラッパーとcreateButtonは従来のtabIndex=-1を保持する。
- editorの5領域にはmakeInertを適用し、finallyで保存前の状態を復元する。保存順序・部分成功・編集保持処理は維持した。
- DOM APIの利用契約をdocs/spec/11.shared_ui_style.mdへ記載した。
- 要求仕様、MP96-01の検証体系、隣接共通部、バックログは変更していない。

## 実行条件

- 実施日: 2026-12-25。Windows、Node v25.6.1、Playwright 1.62.1、Microsoft Edge 159.0.4402.55、headless。
- 外部Playwright: `C:/Users/tioak/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`。必須依存の追加なし。
- 本番: `/MyPalette/`、一括検証所有の専用プレビュー `http://127.0.0.1:65272/MyPalette/`。
- 開発追加検証: 常用 `http://127.0.0.1:3000/MyPalette/`。サーバーは停止・再起動・置換していない。
- サーバー運用はオーナーの「3000番を使う or 新規に立ち上げたら確実に終わらせる」に従った。

## 検証結果

- `node --test tests/implementation/ui/dom.test.js tests/implementation/editor.test.js`: 14件成功。テキスト省略・空文字・0・HTMLとして解釈しない文字列、属性・クリック、成功・通信失敗・競合・評価保存失敗時の5領域のinert保持を確認。
- `node --test tests/implementation/game/view.test.js tests/implementation/game/galleryScreen.test.js tests/implementation/game/galleryViewer.test.js tests/implementation/game/recordsScreen.test.js tests/implementation/game/resultJournal.test.js tests/implementation/devtools/cardIcons.test.js`: 実行結果27件成功。存在しない指定パスについて個別検証済みとは扱わない。実在する既存利用者の検証は全テストでも確認した。
- `npm.cmd test`: 先行実行とサンドボックス内の再実行は中断。検証ランナーのプロセス終了テスト付近で待機した。終了権限に制限がある環境として切り分け、対象コード・期待値は変更せず、権限を調整した一括検証で全件再実行した。
- `npm.cmd run build`: 成功。
- `npm.cmd run verify`: 成功。全464テスト成功、失敗・skipなし。本番ビルド、本番起動、本番入力制御、後片付けがすべて成功。
- 正本の工程別記録: `tmp_verification/2026-12-25T00-48-24-208Z-39380/result.json` と同フォルダーのtests/build/production-startup/browser-interactionログ。
- `node scripts/check/checkUseDiceEditor.cjs <開発URL>`: 成功。対象の設定・評価画面への影響のため選定。一覧、効果編集、評価項目、保存要求なしを確認。
- `node scripts/check/checkDiceList.cjs <開発URL>`: 成功。ボタン生成変更に伴うリスト操作・表示への影響のため選定。reduce/no-preference両方成功。
- `node scripts/check/checkIconPressDescription.cjs <開発URL>`: 成功。span生成変更に伴うアイコン説明接続への影響のため選定。マウス・合成タッチ、5サイズ×3倍率×2言語×2動作設定で確認。
- `node tmp_dom_helpers_browser.cjs <開発URL>`: 成功。保存APIの書き込みをすべて捕捉した分離コンテキストで、成功・通信失敗・競合・評価保存失敗の4条件を確認。保存中は5領域がinertとなり、保存後は元からinertの領域も含めて元の状態へ戻る。
- 上記追加検証の初回は、保存ボタンのポインター操作がControlBarに遮られタイムアウトした。復元契約の検証ではDOMのclick()で保存イベントを開始した。これは合成保存条件の結果であり、通常のポインター保存操作の成功とは扱わない。ポインター遮蔽の既存版比較・原因特定は未確認。
- `node tmp_dom_helpers_attributes.cjs`: 成功。ネイティブDOMで空文字・0・文字列・disabled、ボタンのtype/tabIndex、設定・評価画面の質感を確認。
- `git diff --check`: 成功。`git diff -- public/data dev-data`: 差分なし。保存APIは模擬応答で、保存済み設定の変更なし。

## 後片付けと制約

- 一括検証のcleanupはpassed。65272番の待受消失、39380の検証プロセス終了を確認した。
- 先行全テストのPID 46736・37476も終了済み。常用3000番はPID 8664で待受を維持。
- 分離ブラウザーは各スクリプトのfinallyで終了する。一時スクリプト・証跡・ログはGitへ追加しない。
- Safari・実機タッチは未検証。最小DOM・合成保存・合成タッチの結果を実機の確認とは扱わない。

## 受け入れ判断

- ID: MP90-01-ACCEPT-01。
- 対象: 上記ブランチ全体、0.97.0のDOM共通化と保存後のinert復元。
- 提示資料: 本報告、ブランチ差分、上記検証結果・制約。
- オーナー判断: 受け入れ。変更内容と回帰検証の結果・制約をチャットで説明した後、オーナーから「ok」を得た。追加の修正指示・条件指定はなし。レビューへ進むための終了草案を提示する。
- オーナーが実装フェーズ終了の引継ぎ草案を承認したため、同内容をphase_handover.mdへ保存し、実装成果物とともに終了コミットへ含める。MP90-01はレビュー承認までバックログに保持する。
