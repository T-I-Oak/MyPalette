# v0.96 検証コード整理計画

## 合意内容

- 対象: MP80-13、MP80-14、MP80-15、MP80-16。
- 予定バージョン: 0.96.0。バージョン設定は実装開始時に更新する。
- ブランチ: `refactor/v0.96-verification-cleanup`。
- ゲーム機能・表示、要求仕様、共通リポジトリ、MP90-01のヘルパー共通化は対象外。

## スコープと実装方針

### MP80-13 検証スクリプト

- checkAchievementMaterials、checkConsecutiveAchievements、checkDeckMotion、checkDiscardMotion、checkRecycleMotion、checkStockArea、checkStockDiscardMotion、checkStockMotion（scripts/check配下の.cjs）の互換入口8件を削除する。
- 削除前に各入口がcheckCardSceneまたはcheckCardSceneLimitsへの単なる委譲であることを確認し、残る検証が同じ責務を担う根拠を実装報告に記録する。
- checkGameConnectionのcheckAchievementMaterials呼出しをcheckCardSceneへ変更し、既存の実行順序・引数転送・失敗伝播を維持する。
- scripts/verification.mdの互換入口表・集合入口説明を更新し、関連文書と実行コードの参照を再走査する。バックログ・今回の成果物に残る履歴説明と実行参照を区別する。
- scripts/check内のChromium起動はMYPALETTE_BROWSER_CHANNELを使用し、未指定時の既定値をmsedgeへ統一する。既存のheadless等の起動条件、WebKitの分岐は維持する。Playwrightを必須依存へ追加しない。

### MP80-14 実装テストの命名・配置

- tests/implementation/devServer.test.jsをscripts/cardSettingsPlugin.jsに対応するscripts/cardSettingsPlugin.test.jsへ移す。
- tests/implementation/verificationRunner.test.jsをscripts/lib/verificationRunner.cjsに対応するscripts/lib/verificationRunner.test.jsへ移す。
- tests/implementation/ui/settings.test.jsをui/createSettings.test.jsへ改名する。
- いずれもtests/implementation配下に配置し、相対import、fixture、文書等の参照を更新する。

### MP80-15 要求テストへの移動

- dice/readyMotion、dice/scaledField、game/achievementStaging、game/dayStart、game/deckEvents、game/journalEngine、game/largePalette、game/rollRequests、game/startRoll、paintingImageSizesの10件（.test.js）をtests/implementationからtests/specへ移す。
- 要求仕様の章と照合し、既存のrules_01等の命名に合わせて責務が分かる名前にする。実装単体テストとの重複・境界を確認し、移動対応表を実装報告に残す。
- 相対import、ソースを読むパス、補助モジュール参照を修正する。検証条件・期待値を弱めず、テストの消失を防ぐ。

### MP80-16 翻訳テストの分割

- game/translations.test.jsをcardNames.test.js、game/gameMessages.test.js、game/cardMessages.test.jsへ分割する。
- カード45件のID・日英名・保存JSONに名前を保持しない確認はcardNames、ゲーム文言の日英リソースと日誌句読点はgameMessages、各カード効果の説明と未解決プレースホルダー・英語への日本語混入はcardMessagesで確認する。
- 言語キャッシュとlocalStorageの準備・復元を各テストで独立させ、既存の検証範囲を維持する。

## 完了条件・検証方針

- 互換入口8件が削除され、実行・利用手順に古い参照がない。集合入口が従来の検証責務を維持する。
- Chromiumチャンネルの固定指定や異なる既定値がなく、環境変数が各起動経路へ反映される。
- 改名3件、移動10件、翻訳の分割について、旧新対応と検証内容の保存を確認できる。
- 変更スクリプトの構文確認、移動・分割後の対象テスト、環境変数指定と未指定の起動設定確認を行う。ブラウザー設定の確認方法と実ブラウザー確認範囲を実装報告へ記録する。
- 専用開発サーバーでcheckGameConnectionとcheckCardSceneLimitsを実行し、集合入口と削除した互換入口の実体を確認する。必要な追加検証は変更内容と各仕様の検証節に基づいて選定する。
- 最終差分でnpm.cmd run verifyを実行し、全テスト、本番ビルド、本番起動・入力制御検証の結果を確認する。失敗や前提不足は調査し、省略を成功扱いにしない。
- 常用サーバーと保存済みデータを変更せず、専用サーバーの停止を確認する。結果・環境・未確認事項を実装報告へ記録する。
- 実装後に作業全体の受け入れ判断を求め、その後に実装フェーズ終了草案を提示する。バックログ項目の削除はレビューで承認されるまで行わない。
