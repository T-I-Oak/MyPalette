# v0.89.0 小ヘルパーの共通化

対象はバックログの MP80-07。開発ブランチは `refactor/v0.89-shared-dom-helpers`。

## 開発範囲と実装方針

- DOM要素とクラスの設定を共通化し、`galleryScreen.js`、`galleryArtwork.js`、`galleryViewer.js`、`recordsScreen.js`、`resultJournal.js` の生成処理を置き換える。
- ギャラリー一覧・拡大表示・ランキングの翻訳付きボタン生成を共通化する。既存の文言バインド、ボタンの型、タブ順、クリック処理と画面固有の属性を維持する。
- `galleryViewer.js`、`resultScreen.js`、`cardDetail.js`、`confirmation.js` にある背面要素の `inert` の退避・復元を共通化する。各呼び出し元が対象要素と退避・復元のタイミングを決める。すでに `inert` の要素は復元後もその状態を保つ。詳細、拡大表示、日誌が重なる場合は、各画面を閉じた時点で直前の状態に戻す。
- 実装開始時に `package.json` と `package-lock.json` を v0.89.0 に更新する。

## 対象外

- 動的に追加される背面要素も監視する `gameModal.js` と、既存のゲーム盤面・エディターへの展開。
- 絵画要素の生成の統合（MP80-08）、CSSや画面仕様の変更。

## 完了条件と検証

- 対象5ファイルのDOM生成、3箇所の翻訳付きボタン生成、4箇所の `inert` の退避・復元がそれぞれ共通の処理を使う。
- 画面表示、日英切り替え、ボタン操作、背面の入力遮断と復元が従来どおり動く。詳細を閉じた後も拡大表示や日誌の背面に対する入力遮断が維持され、拡大表示を閉じると一覧を再び操作できる。破棄・再表示でも入力遮断が残らない。
- [検証の作業フロー](../02.verification_workflow.md)に従い、`npm.cmd run verify` で全テスト、本番ビルド、本番起動・入力制御を確認する。
- 分離したブラウザーで `checkGallery.cjs`、`checkPersonalRecords.cjs`、`checkResultJournal.cjs`、`checkCardDetail.cjs` を実行する。確認画面の開閉と背面遮断は操作で確認する。共通化の影響箇所を既存検証で確認できない場合は、当該箇所を追加で検証する。
