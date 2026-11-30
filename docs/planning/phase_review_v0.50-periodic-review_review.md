# レビュー報告: v0.50定期見直し

対象ブランチ: `review/v0.50-periodic-review`（レビュー時点の先頭コミット `e1532370`）
計画: `docs/planning/phase_review_v0.50-periodic-review_plan.md`
実装報告: `docs/planning/phase_review_v0.50-periodic-review_implementation.md`

## 照合方法

計画書の完了条件と開発スコープ（5観点と明示項目4件）に対し、ブランチ上の成果物（計画書・実装報告・バックログ・仕様・設定ファイル・ソース・素材配置）を読み、実装報告の記載と実物を突き合わせた。テストとビルドは再実行していない（実装報告でも未実行と明記されている）。

## 照合結果

- バージョン: `package.json` は 0.50.0 で、計画どおり。
- ファイル数: master の514件から496件への増減が、報告の内訳（削除：easel 1件・スクリプト23件・.gitkeep 3件、追加：フィクスチャ5件・docs/02・サムネイル・計画書・実装報告、移動は増減なし）と一致した。
- CSS: `!important` は0件、静的なインラインスタイルは0件。旧状態クラス名（`.is-pinned`、`.is-preparing`、`.has-completion`）はコード内に残っておらず、新名はコード・テスト・文書で18か所（報告の記載と一致）。
- バックログ: A5 の分類再編後も、MP項目の ID は master の11件すべてが残っている（喪失なし）。
- project_info: `public/data/project_info.json` は、公開準備で確定した内容（紹介文・タグ4件・「1月公開予定」バッジ・COMING SOON ボタン（pending）・ロゴ・サムネイル参照）と一致した。
- スクリプト構成: `scripts/check/` 54件、`scripts/review/` 9件、`scripts/lib/` 3件、`scripts/fixtures/` 5件、`cardSettingsPlugin.js` は直下で、報告どおり。
- 素材配置: `flyer/`、`icons/`、`title/`、`backgrounds/` が作られ、`items/` と `easel.png` は消滅、`src/` 内の画像は0件。旧配置への参照は残っていない。
- B1: `src/game/diceListPreferences.js` は DataManager の `getSavedData`/`setSavedData` と移行定義を使う形になっていた。
- 製品バグ: 実装報告の「製品バグ0件」と矛盾する新たなバグは、成果物の範囲では見つからなかった。

## 指摘

- R1: `src/game/view.js` がブランチで501行あり、共通コーディングガイドの1ファイル500行制限を1行超えている（master では500行で、このブランチの変更で増えた）。実装報告の「src の全 JS ファイルは 500 行以内だった（最大は `src/game/view.js` の 500 行）」という記載は、実物と一致しない。
- R2: `public/assets/field/palette.png`（field/ の1ファイルフォルダ）について、計画で既知の点として挙げたにもかかわらず、実装報告に判断の記録がない。palette.png 自体は使用されているため残置は妥当と考えられるが、判断が記録されていない。

## 未確認事項

- テストとビルドは未実行（読み替えにより完了条件に含めない）。特に C6（画像の移動）はビルド成果物への影響が未確認である。
- C1（easel.png の削除）はリポジトリ内の参照で判断されており、リポジトリ外からの参照は確認されていない（実装報告に明記）。
