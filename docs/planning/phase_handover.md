## 次に開始するフェーズ

実装

## 直前のフェーズで完了したこと

MP80-05 の開発範囲・完了条件・検証方針をオーナーと合意し、`refactor/v0.87-card-settings-validation` ブランチを作成した。初回実装バージョンは v0.87.0。詳細は `docs/planning/phase_refactor-v0.87-card-settings-validation_plan.md` に記載した。

## 次担当への注意事項

- `main.js` の2箇所の `catch` を取り除く。取得失敗は読み込み結果から判定し、既存の日英の再試行案内を維持する。例外を捕捉する場合は、呼び出し先の仕様が定める対処可能な失敗に限り、想定外の例外は伝播させる。
- カード設定の完成チェックは、配布元の `public/data/cards.json` を対象にしたブランチ終了前の必須テストへ移す。カードエディターでの下書き保存は維持する。
- 初回実装開始時に `package.json` と `package-lock.json` を v0.87.0 に更新する。対象テストと `npm.cmd run verify` を実施し、結果を実装報告へ記録する。
