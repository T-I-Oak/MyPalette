# 検証スクリプトの修正計画

## 合意内容

- 対象: VERIFY-01・VERIFY-02・VERIFY-03。
- 予定バージョン: `v0.68.0`。実装開始時に `package.json` と `package-lock.json` を更新する。
- ブランチ: `fix/v0.68-verification-scripts`。
- 目的: 本番成果物と開発専用ページの検証経路、独自入口の初期化、非公開カードの表示判定を現行の契約へ合わせ、検証スクリプトを完走できる状態にする。

## スコープと実装方針

### VERIFY-01: 本番成果物と開発専用ページの分離

- 対象は `scripts/check/checkBrowserInteraction.cjs` と関連する検証手順。
- `MYPALETTE_VERIFY_DIST=1` のときは、ゲーム本体の入力検証を維持し、開発専用の `dev.html` への遷移・検査を行わない。
- 通常の開発モードでは、開発者入口のバージョンとゲーム用入力制御の非適用を引き続き確認する。
- 成功ログから実行した検証範囲を判別できるようにし、本番検証で開発者入口まで確認したと誤認させない。
- `dev.html` を本番ビルドへ追加して解決しない。

### VERIFY-02: 独自入口の初期化

- 対象は `scripts/check/checkDiceSelection.cjs` と `scripts/check/checkCardInteraction.cjs` の検証用HTML。
- 正式入口 `src/main.js` と `src/version.js` を参照し、ゲーム生成前に `initializeAppVersion()` を実行する。
- ズーム・コンテキストメニューの共通抑止など、操作検証に必要な正式入口の初期化契約を照合して適用する。
- タイムアウトの延長や例外の無視で初期化不備を隠さず、既存の選択・ドラッグ・カード操作の検査を維持する。

### VERIFY-03: 非公開カードの表示判定

- 対象は `scripts/check/checkAcceptanceInformation.cjs` の非公開カード検査。
- 静止時の表面非表示は `visibility: hidden`、反転中の表裏遮蔽は `backface-visibility: hidden` という現行の表示契約に沿って確認する。
- 静止状態を確認する箇所で反転中だけのCSS値を必須にしない。反転中の確認は、既存検査の有無を調べ、必要なら対象スクリプト内で演出状態を確実に観測する。
- 裏向き状態、`inert`、`aria-hidden` の検査を維持し、表面が露出する不正状態を成功と扱わない。
- 判定修正後、公開情報チェック全体を最後まで実行する。

## 対象外

- ゲーム本体の挙動・表示、要求仕様、共通ライブラリの変更。
- イーゼルのプール化、カードCanvas集約、追加機能など他のバックログ項目。
- 検証スクリプト全体の再設計、Playwrightの必須依存化。
- 計画・実装段階でのバックログ完了項目の削除、マージ・push・公開。

## 完了条件

1. 入力検証が開発モードと本番成果物モードの両方で完走し、それぞれの検証範囲が明確である。
2. ダイス選択・カード操作の両検証が必要な初期化後に完走し、未設定バージョンに起因する例外や待機失敗がない。
3. 公開情報チェックが完走し、非公開カードの表示・操作・アクセシビリティの遮断確認を維持する。
4. 保存済みカード設定・評価データを変更しない。
5. 全テストと本番ビルドが成功し、対象検証を含むコマンドと結果を実装報告へ記録する。失敗時は共通手順に従い原因と対応を記録する。

## 検証方針

- 変更前の対象スクリプトで既知の失敗を再確認し、修正後の結果と対応付ける。
- 開発URLで次を実行する。
  - `node scripts/check/checkBrowserInteraction.cjs <開発URL>`
  - `node scripts/check/checkDiceSelection.cjs <開発URL>`
  - `node scripts/check/checkCardInteraction.cjs <開発URL>`
  - `node scripts/check/checkAcceptanceInformation.cjs <開発URL>`
- `npm.cmd run build` 後、`MYPALETTE_VERIFY_DIST=1` を設定した検証プロセスで入力検証を実行する。既存の `installBuiltAssetRoutes` によるブラウザー内の置換を使用する。
- 本番起動の回帰確認として、同じ本番成果物モードで `node scripts/check/checkProductionStartup.cjs <開発URL>` を実行する。
- 製品側の誤った非公開状態を判定が検出できることを、検証ブラウザー内だけの状態変更等で確認し、検査の弱体化を防ぐ。
- 実装終了草案前に `npm.cmd test` と `npm.cmd run build` を実行する。
- Playwrightの指定は `MYPALETTE_PLAYWRIGHT_MODULE` を使用し、証跡・一時ファイルは `tmp_` とする。保存済み設定は書き換えない。
- 常用サーバーを勝手に再起動せず、独自に起動した検証サーバーは終了草案前に停止して報告する。
- Chromiumの自動検証とSafari実機確認を区別する。

## 文書と成果物

- 実装した検証経路と実行条件を `docs/02.verification_workflow.md` へ反映する。
- 実装報告は `phase_fix_v0.68-verification-scripts_implementation.md` とし、対象検証・全テスト・本番ビルド、失敗の調査、変更した検査の根拠を記録する。
- 利用者に見える変更を予定しないため、UXのオーナー検証対象は想定しない。実装報告にその理由を記録する。範囲外の挙動・UX変更が必要なら実装前に相談する。
- バックログの削除対象はレビューで完了条件を照合し、承認後に整理する。
- 共通部は参照専用とし、問題があればオーナーへ報告する。
