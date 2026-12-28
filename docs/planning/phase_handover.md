# フェーズ引継ぎ

## 次に開始するフェーズ
実装

## 直前のフェーズで完了したこと
- MP96-01の開発範囲・対象外・完了条件に合意した。
- 予定バージョンをv0.101.0とした。
- feature/v0.101-test-selectionブランチを作成した。
- docs/planning/phase_feature_v0.101-test-selection_plan.mdに、5項目の作業分割と実装・テスト方針を記載した。

## 次担当への注意事項
- 実装開始時にpackage.jsonとpackage-lock.jsonをv0.101.0へ更新する。
- 既存npm testとverify --fullを実測し、安定性問題が再現したら原因と影響を報告する。
- filesの宣言基準と既存宣言の補完を自動選定の前提として扱う。
- 実行区分はalways/changedのみ。未分類・対応欠落・基準不明を成功にしない。
- GameWorksOAKは参照専用。スコープを広げる必要があれば再合意を得る。
