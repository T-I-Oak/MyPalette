# 最大信用ランキングの実装報告

## 実装結果

- 確認バージョン: 0.77.0。ブランチ: feature/v0.77-max-credit-ranking。
- engine.jsがmaxCredit（初期値3）・maxCreditDay（初期値1）・maxCreditOrderを保持する。出荷による最高値更新時だけ更新し、同値再到達では初回日を維持する。信用増加は出荷、減少は日末の未使用ダイス処理のみであることを確認した。
- Game.result()は最大信用と初回到達日を含む独立した確定結果を返す。runJournalはゲームから受け取った最高値が3を超える場合だけ信用の出来事を生成する。共通の発生順を予約し、出荷・信用・報酬による他の出来事の順序を維持する。
- personalRecordsは最大信用を含む4観点の各上位10件の和集合（最大40件）を保存する。数値降順・終了日時降順・記録順降順、連番順位を維持する。圏外除外で累計・代表作品を変更しない。
- 新キーcreditRecordsを共通DataManagerのinitで初期化する。旧playRecordsとgalleryは残存しても参照・復元・補完しない。新形式のランキング・ギャラリー・作品統計・総ゲーム数・解放状態を一緒に初期化／リセットする。UI設定・共通言語・カード設定は維持する。
- recordsScreenに最大信用／Peak creditの切り替えと数値欄を追加。900px以下を段組みにし、600〜700pxかつ高さ420px以下では横一列を維持する。選択数値の強調、代表作品、拡大・詳細、スクロールと安全領域を維持する。
- increaseFameの日本語説明を「名声を獲得する。」へ変更。英語と減少説明は変更していない。
- 永続化・日誌・ギャラリー・ランキング仕様、検証手順、関連ブラウザースクリプトと日誌確認ページの生成処理を更新した。要求仕様と共通リポジトリは変更していない。

## 対象テスト

2026-12-14実施。

`node --test tests/implementation/game/engine.test.js tests/implementation/game/journalEngine.test.js tests/implementation/game/runJournal.test.js tests/implementation/game/personalRecords.test.js tests/implementation/game/galleryRecords.test.js`

35件成功。初期最大値・低下・同値再到達・最高値更新・初回日・日誌順序・結果の独立性、日誌から独立した最大信用集計、4観点の同値順、互いに異なる上位10件による40件保存、圏外累計・代表作品、新旧保存分離・再読込・リセット・UIキー保持を確認した。

複雑な状態管理・集計は実装前にテストを追加し、最高値未保持・旧記録参照・30件制限の失敗を確認してから実装した。追加テストの結果要約配列末尾への依存は、配列の順序が保存契約ではないため記録順による検索へ修正した。

## 全テスト

`npm.cmd test`: 430件成功、失敗0。

## 本番ビルド

`npm.cmd run build`: 成功（Vite 7.3.7、184 modules）。

## ブラウザー検証

既存http://127.0.0.1:3000/MyPalette/を使用。サーバーの停止・再起動・追加起動は行っていない。検証は分離したEdgeの保存領域を使用し、オーナーのブラウザー保存・cards.jsonを変更していない。

Playwright指定: `MYPALETTE_PLAYWRIGHT_MODULE=C:/Users/tioak/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright`。Edge 158.0.4370.61。日英・reduce／no-preferenceで確認。

- `node scripts/check/checkPersonalRecords.cjs http://127.0.0.1:3000/MyPalette/`: 成功。4観点×日英×2動き設定×9サイズの144配置。正式入口の終了・一回保存（最大信用3も保存）・再読込・再開始、空状態、順位、一覧末尾、代表作品の拡大・統計・詳細・復帰を確認。証跡: tmp_personal_records/report.jsonと画像。
- サイズ: 1200×800、768×1024、1024×768、375×667、667×375、375×553、667×285、390×844、844×390。
- `node scripts/check/checkRecordsSafeArea.cjs http://127.0.0.1:3000/MyPalette/`: 成功。9サイズ×日英×2動き設定×安全領域2条件の72配置。余白ゼロ／上24・左右44・下34pxのCSS応答置換による模擬検証。4観点ボタン・一覧・帰還の収まり、バー末尾到達、再表示を確認。証跡: tmp_records_safe_area/report.jsonと画像。
- 追加した768px幅・安全領域ありの初回検証で、ワイド表の最小幅によるはみ出しを検出。段組みの境界を700pxから900pxへ変更して解消し、72配置を再実行した。スクロール不要のタブレットでも末尾に到達していることを正しく判定するよう検証を修正し、リサイズ後は2描画フレーム待つようにした。
- `node scripts/check/checkRecordResetAlignment.cjs http://127.0.0.1:3000/MyPalette/`: 成功。56配置、2動き設定のリセット・取消・保存失敗・設定保持・ゲーム続行・終了後の初回保存・再読込・再開始を確認。証跡: tmp_record_reset_alignment/。
- 実機Safariは未確認。画面サイズと安全領域の模擬検証を実機確認とは扱わない。

## オーナー検証

UX-RANKING-01（確認バージョン0.77.0）: ランキング画面の4観点の読みやすさ・切り替え操作感・選択数値の強調・代表作品とのバランスを一つのまとまりとして確認する。最大信用の追加と狭い画面の配置変更の受け入れ判断が必要なため提示する。

PCでは列見出し付き、900px以下は日付・4数値・作品を段組み、600〜700pxの低い横画面では横一列。選択した観点の数字を拡大する。空状態の文言、取得失敗案内、終了画面は既存表示を維持する。

確認資料: tmp_personal_records/ranking-ja-reduce-1200-800.png、ranking-en-reduce-375-667.png、ranking-en-reduce-667-285.png、ranking-ja-reduce-768-1024.png。合成結果による配置確認である。

必要に応じて既存開発URLを再読込し、ゲーム終了→終了→記録から4観点を切り替え、代表作品を開いて戻る。切り替えた観点が強調され、一覧を読み進めて作品閲覧から戻れることが期待結果。

2026-12-14、4観点の読みやすさの意味（項目名と数値の対応・選択中の項目の識別・スマホでの収まり）を説明後、オーナーの「ok」によりUX-RANKING-01を受け入れとして記録した。修正フィードバックなし。引継ぎ書は終了草案の承認後に更新する。
