# v0.97 DOMヘルパー共通化計画

## 合意内容

- 対象: MP90-01「小ヘルパー共通化の取り残しを寄せる」全体。
- 予定バージョン: 0.97.0。package.json・package-lock.jsonのバージョンは実装開始時に更新する。
- ブランチ: `refactor/v0.97-dom-helpers`。
- 要素・ボタン生成の基本処理を共通化し、画面固有の装飾・翻訳・イベント処理を維持する。
- カード設定の保存中はmakeInertを使い、成功・失敗ともに保存前のinert状態を復元する。
- MP96-01の検証体系変更、追加機能、要求仕様・共通リポジトリの変更は対象外。

## 現状と対象

- src/ui/dom.jsのcreateElementはタグとクラスのみを扱う。既存利用者にはdevtools/cardIcons、galleryArtwork、galleryScreen、galleryViewer、recordsScreen、resultJournal、translatedButtonがある。
- src/game/view.js、src/editor.js、src/evaluationEditor.jsに要素生成の基本処理が重複する。ただしeditorとevaluationEditorには画面固有の質感付与があり、単純な関数置換では失われる。
- view.jsとeditor.jsのbuttonは基本生成・クリック登録が重複し、view側にはdisabled引数がある。
- src/cardIcons.jsにはspan専用の生成処理、src/game/diceList.jsにはtype・tabIndex・クラス・aria-labelを設定するボタン生成処理がある。
- editor.jsの保存処理は5領域をinertにし、finallyで一律falseへ戻す。既存makeInertは元の状態を保存・復元できる。

## 実装方針

1. createElementの既存のタグ・クラス引数を維持し、任意のテキストを扱えるよう拡張する。未指定と空文字・数値を区別し、textContentを用いる。ボタンのtabIndex=-1を共通化するときは、既存利用者が意図する属性や設定順を確認する。
2. ボタンの基本生成をui/dom.jsへ集約する。type、tabIndex、クラス、テキスト、クリック処理、disabledについて対象利用者の振る舞いを保持する。ダイスリストのaria-labelや翻訳バインドなど、用途固有の処理は利用側で維持する。
3. view、editor、evaluationEditor、cardIcons、diceListの対象ヘルパーを共通処理へ接続する。装飾等を追加する薄いラッパーは残せるが、基本生成の重複は残さない。対象外のDOM生成を一律に置換する作業には広げない。
4. editorの保存処理は5領域にmakeInertを適用し、成功・例外・部分保存失敗を含めfinallyで返された復元処理を呼ぶ。保存順序、競合処理、編集内容保持、通知を維持する。
5. API契約や実装仕様の説明・検証参照に変更が必要なら関連文書を更新する。要求仕様は変更しない。バックログ項目はレビューで完了条件を照合し、承認されるまで削除しない。

## 完了条件

- MP90-01に列挙された対象が共通ヘルパーを利用し、要素・ボタン生成の基本処理の重複が解消している。
- タグ、クラス、テキスト、質感、翻訳、クリック動作、type、tabIndex、disabled、aria-labelが利用箇所の契約を満たす。既存createElement利用者にも回帰がない。
- カード設定の保存中は操作が抑止され、成功・失敗・部分保存失敗の後で各領域の元のinert状態が復元される。元からinertの領域を解除しない。
- 設定画面・ゲーム画面・ダイスリスト・アイコンの表示と操作に意図しない変更がない。
- 対象テスト、全テスト、本番ビルド、必須および選定した追加ブラウザー検証の結果・環境・未確認事項を実装報告へ記録し、失敗・未実施を成功扱いにしない。

## テスト・検証方針

- tests/implementation/ui/dom.test.jsで後方互換、任意テキスト、ボタン属性・クリック処理、inert復元を確認する。単なる実装の写しにせず利用契約を検証する。
- editor.test.jsで実際のmountEditor・保存処理を使い、成功・通信失敗・競合・評価保存失敗時の復元と、保存前からinertの領域の保持を確認する。保存先は模擬応答にする。
- game/view.test.js等の対象テストと、既存共通ヘルパー利用者の関連テストを実行する。最小DOMでネイティブ入力・描画を確認済みとは扱わない。
- 専用開発サーバーでcheckUseDiceEditor.cjs、checkDiceList.cjs、checkIconPressDescription.cjsを実行し、設定・評価画面、ダイスリストの翻訳・操作、アイコン説明への接続を確認する。既存スクリプトにない保存前inert状態の復元条件や対象属性・装飾は、保存APIを捕捉したブラウザー検証を補って確認する。
- 最終差分でnpm.cmd run verifyを実行し、全テスト・本番ビルド・本番起動・本番入力制御の各工程と後片付けの成功を確認する。追加検証の選定理由・コマンド・結果も記録する。
- Playwrightは既存の外部モジュールを使い、必須依存へ追加しない。常用サーバーを変更せず、専用の実URLと停止確認を記録する。ブラウザーは分離コンテキストを使い、public/data・dev-dataの保存済み設定を変更しない。
- 実装後にブランチ全体の受け入れ判断を求め、判断・フィードバック対応を記録してから実装フェーズ終了草案を提示する。
