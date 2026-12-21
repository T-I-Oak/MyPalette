# v0.91.0 絵画要素の生成を一本化する

対象はバックログの MP80-08。開発ブランチは `refactor/v0.91-shared-painting-artwork`。

## 開発範囲と実装方針

- `Card.js` と `resultJournal.js` の絵画DOM生成を、ギャラリーが使用する `paintingArtworkElement.js` に統合する。共通関数がコンテナ、マスク用CSS変数、レイヤー順、画像クラス、ドラッグ抑止、`bindPainting` による画像の結び付けを扱う。
- 共通関数にレイヤーごとの代替テキストを指定できる引数を設ける。カードは Step 0 の画像または現在ステップの画像へ、言語切替に追従するカード名を設定する。その他のレイヤーと日誌・ギャラリーの画像は空の代替テキストを維持する。日誌のボタンのアクセシブル名は既存のカード名を維持する。
- カード面の再生成、詳細閉鎖、日誌・ギャラリー破棄などにおける画像待機の中断は、既存の各呼び出し元で管理する。
- 実装開始時に `package.json` と `package-lock.json` を v0.91.0 に更新する。

## 対象外

- 画像取得・代替画像・先読みの仕組み、Canvas合成、見た目や操作の変更。
- MP80-09 以降の改善項目。

## 完了条件と検証

- カード、日誌、ギャラリーが同じ絵画DOM生成処理を使い、Step 0〜3 の画像順・マスク、代替テキスト、取得失敗時の代替表示と破棄時の中断が従来どおり動作する。
- `tests/implementation/game/paintingArtworkElement.test.js` を追加し、Step 0〜3 の生成結果、画像の順序とマスク、ドラッグ抑止、空の代替テキストとカード名の言語切替を確認する。
- [検証の作業フロー](../02.verification_workflow.md)に従って `npm.cmd run verify` を実行し、全テスト、本番ビルド、本番起動・入力制御を確認する。
- 専用開発サーバーと分離ブラウザーで `checkPaintingArtwork.cjs`、`checkPaintingImages.cjs`、`checkResultJournal.cjs`、`checkGallery.cjs` を実行する。画素照合、取得失敗時の表示・破棄、日誌のサムネイル、ギャラリーの絵画表示を確認し、既存検証で確認できない変更箇所は追加で確認する。
