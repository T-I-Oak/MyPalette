# フェーズ引継ぎ

## 次に開始するフェーズ
実装

## 直前のフェーズで完了したこと
- MP96-01第2スコープ（T01〜T09）の範囲・対象外・完了条件について合意した。
- refactor/v0.99-test-consolidationブランチを作成した。
- docs/planning/phase_refactor_v0.99-test-consolidation_plan.mdに実装・検証方針を記録した。
- 予定バージョンを0.99.0とした。

## 次担当への注意事項
- 初回実装開始時にpackage.json/package-lock.jsonを0.99.0へ更新する。
- docs/testing/01〜06の契約と計画書に従う。
- 今回は宣言API・保証の是正・固定全件入口まで。Git差分による自動選定は第3スコープで扱う。
- 移管前後の保証を照合し、準備不足・実行漏れ・比較基準や実機証跡の不足を成功扱いしない。
- MP96-01全体は未完了として維持する。
- GameWorksOAKは参照専用とする。
