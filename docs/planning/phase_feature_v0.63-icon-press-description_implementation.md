# ICON-01 実装報告

## 実装内容

- 対象ブランチは`feature/v0.63-icon-press-description`、確認版は`0.63.0`。
- `package.json`と`package-lock.json`を`0.63.0`へ更新した。
- `src/iconPopovers.js`のクリック固定・多段管理を、1組の表示元と説明コンテナの管理へ変更した。
- マウスのホバーは元の説明1行、マウス・タッチの押下中は特殊面参照の補足を同じ説明内に追加する。補足は既存の`effectParts`から取り出し、1段だけ生成する。
- マウス解除時は実座標のヒット対象でホバー継続を判断し、継続時は1行へ戻す。タッチ解除、取消、ホバー解除、スクロール、ウィンドウ非アクティブ化、ページ非表示、解放時は閉じる。別ポインターの解除では現在の押下を変更しない。
- 説明欄内のアイコンは表示専用とし、クリック固定用CSSを削除した。説明自体はポインターを遮らない。
- `docs/spec/16.effect_common_ui.md`を表示契約の正本として更新し、11・14・19章と検証フローを整合させた。要求仕様・共通部・保存済みカード設定は変更していない。

## 対象一覧と操作の競合

| 対象 | 生成・解放経路 | 競合と対応 |
| --- | --- | --- |
| 通常カード・詳細カードの目標 | `paintingIcons`、`Card.setFace`・タブ変更、詳細close | clickのカード面への伝播を止め、ルートのcaptureによる目標検索は維持する。 |
| 通常カード・詳細カードの効果 | `effectGraphic`、同上 | 説明操作で詳細を誤開閉しない。タブ変更・再描画時に解放する。 |
| カードの目標・プレイ時・達成時見出し | `paintingBlock`→`bindPaintingHeading`、同上 | 説明は1行。Tab対象外とキーで開閉しない契約を維持する。 |
| ダイスリストの通常面・特殊面 | `bindDieFaceDescription`、行置換・候補切替・hide・reset・dispose | 面の参照とダイス本体の選択を区別し、ドラッグ・内部スクロールを遮らない。 |
| 通常ダイス獲得候補の面 | 同上 | 説明では候補を確定しない。獲得ボタンだけで確定する。 |
| 手札の効果案内 | `handPresentation`→`paintingIcons`、更新・dispose | 案内の配置を維持し、適用後に説明も解放する。 |
| 効果通知本文の特殊面参照アイコン | `effectNotices`→`effectBody`、通知消去・dispose | 通知の本文内アイコンから効果説明を表示する。説明欄に生成した本文内アイコンは追加操作を持たない。 |

`goalIcons`・`effectIcons`など開発者用の編集・確認経路の入力契約は変更していない。通知見出しにも説明を追加していない。

## 対象テスト

`node --test tests/implementation/iconPopovers.test.js`：13件成功。

先にホバー→押下→解除、タッチ解除、取消・スクロール・blur・解放のテストを書き、旧実装で8件の失敗を確認してから実装した。追加分はページ非表示、対象切替・別ポインター解除、画面外解除、子要素のblurとウィンドウblurの区別を検証する。

## ブラウザー検証

既存`http://127.0.0.1:3000/MyPalette/`を使用した。Playwrightは環境変数`MYPALETTE_PLAYWRIGHT_MODULE`へ`C:/Users/tioak/AppData/Local/Temp/mypalette-v027-playwright/node_modules/playwright`を設定し、Edge headlessを実行した。

以下はすべて`node scripts/check/<ファイル名> http://127.0.0.1:3000/MyPalette/`で実行した。

| コマンドのファイル名 | 結果 |
| --- | --- |
| `checkEffectCommonUi.cjs` | 成功。ホバー、マウス・Chromiumタッチ押下中の補足、解除、本文内の操作禁止、キー契約、通知寸法・日英・自動消去。 |
| `checkIconDescriptions.cjs` | 成功。通常面3形態・見出し、アイコンと本文の順、押下・解除、320/390/1200px、倍率・リサイズ、再描画、日英、正式画面の版番号。 |
| `checkIconPressDescription.cjs` | 最終ソースで成功。1200×800・800×1200・390×844・844×390・1200×180、倍率0.6/1/1.5、日英、通常／動きを減らすの60条件で、マウスとChromiumタッチを確認。本文全文の収まり、画面内座標、取消・画面外解除・再描画・dialogも成功。 |
| `checkHandStepNotice.cjs` | 成功。PC・390pxのタッチ入力、案内と絵画の高さ一致、押下表示・解除、適用後消去。 |
| `checkCardDiceSearch.cjs` | 成功。画材／色／組合せ、ロール中・使用済み、検索件数・期限、該当なし、ゲーム状態不変、詳細の誤開閉なし。 |
| `checkDiceList.cjs` | 通常／動きを減らすの両方で成功。面説明、選択同期、検索、詳細の背面操作抑止、リスト移動・全行スクロール。 |
| `checkDiceAcquisition.cjs` | 通常／動きを減らす、永続・一時・複数・混在・達成時の全ケース成功。候補面説明と候補選択・詳細・検索の両立。 |
| `checkDiscardArea.cjs` | 最終ソースで成功。捨て札の説明押下・タブ・詳細、A/B配置、状態不変。 |
| `checkIconCleanup.cjs` | 成功。12回の更新・4回のゲーム終了を検証し、古い監視登録・監視漏れとも0、最終登録数0。 |

画像は`tmp_icon_press/`、`tmp_hand_step/`などへ保存した。390px英語の2行補足と正式画面の説明位置を画像でも確認した。一時成果物はGit追跡・本番ビルド対象外。

## 失敗時の調査と対応

- 旧ブラウザー検証の固定表示・入れ子前提を今回の契約に変更し、実際のtouchStart/touchEndの間に検査する`holdIcon.cjs`を追加した。
- タッチ対応コンテキストでマウスイベントが来てもCSSの`:hover`がfalseとなる条件があった。解除座標で実際の対象を調べる方式に変更して成功した。
- 検索検証の開始待ちでタイムアウトした。補助ページが共通DataManagerの使用前にバージョンを初期化しておらず、`getMajorVersion`で失敗していた。検索・捨て札の補助ページへ既存の`initializeAppVersion`を追加し、成功した。
- 捨て札のタブ操作後に押下説明が消えた。captureした子要素のblurも取消扱いにしていたため、ウィンドウ自身のblurに限定した。回帰テストと捨て札再検証が成功した。
- 初期の検証でVite HMRのWebSocketにローカルネットワークアクセス警告が出たが、HTTPによるモジュール読込・検証操作は成功した。サーバー設定を変更していない。
- 最終の全テスト再実行で、サンドボックス内のHTTP接続が`EACCES 127.0.0.1:5173`となった。同じ`npm.cmd test`を通信可能な実行環境で再実行し、353件成功を確認した。ソース変更は行っていない。

## 全テストと本番ビルド

- `npm.cmd test`：353件成功、失敗・スキップ0。
- `npm.cmd run build`：成功。150モジュールを変換し、正式入口のみ生成した。
- `git diff --check`：成功。

## オーナー検証

確認版は`0.63.0`。`node scripts/review/createIconPressReview.cjs`と`node scripts/review/createHandStepReview.cjs`で確認ページを生成済み。保存済み設定を変更せず、正式表示とセッションを使用する。

実機の確認先は公開previewの https://t-i-oak.github.io/MyPalette/preview/ 。「ゲーム開始」後のカード・詳細・ダイスリストで確認する。`tmp_`確認ページはローカル専用で公開しない。3項目のIDと期待結果は公開版でも継続使用する。

| ID | 理由・操作・期待結果 | 判断 |
| --- | --- | --- |
| ICON-01-PC | 読みやすさと操作感の判断。`tmp_icon_press_review.html`の手札の特殊面変更アイコンをホバー→押下→解除する。1行→同じ欄の2行→1行、ホバー解除で消える。 | 確認済み（公開v0.63.0、オーナー回答「確認okです」） |
| ICON-01-TOUCH | Safari等の実機差異の判断。同じ説明を実機で押し続けて解除し、長押し・スクロールも試す。補足ありは押下中2行、なしは1行、解除・取消で残らない。Chromium検証で代替しない。 | 確認済み（公開v0.63.0、オーナー回答「確認okです」） |
| ICON-01-INTEGRATION | 利用時の操作感の判断。同じページで詳細・目標検索、リストの説明・選択・ドラッグ・スクロールを操作する。詳細が誤開閉せず、既存の操作を維持する。手札案内は`tmp_hand_step_review.html`でも確認できる。 | 確認済み（公開v0.63.0、オーナー回答「確認okです」） |

3項目は公開v0.63.0に対するオーナーの「確認okです」により確認済みとして記録した。修正フィードバック・保留項目はない。引継ぎ草案への承認を受け、承認された内容を引継ぎ書へ保存した。

## サーバー管理

開始時に常用3000番はPID 55472のMyPalette Viteで、HTTP 200を確認した。常用サーバーを使用し、停止・再起動・置換・追加起動はしていない。全テスト内の一時HTTPサーバーはテスト自身がcloseする。

## 実機検証用preview公開

- オーナーの実機検証用公開指示に基づき、開発ブランチの途中コミット`475a2b03ee8f6f964f1fb3c5bd4049b56ecade7e`をpushし、`deploy.yml`を開発ブランチ指定で実行した。masterへのマージ・正式版更新は行っていない。
- push直前にGameWorksOAKがmasterで、HEADとremote masterが`27c7b08495b62160160e72d1bfaf81979fd0b68e`で一致し、`src/lib`の未コミット・未追跡変更がないことを確認した。
- `DEPLOY_BASE_PATH=/MyPalette/preview/`でローカルの本番ビルド成功。ActionsでもNode.js 24の依存復元・ビルド・配置先検査が成功した。
- 公開ワークフロー：https://github.com/T-I-Oak/MyPalette/actions/runs/47782862423 （成功）。対象は上記途中コミット、共通ワークフローと共通checkoutはどちらも`27c7b08495b62160160e72d1bfaf81979fd0b68e`。ジョブログで確認した。
- 配置先は`gh-pages`の`preview/`、公開コミットは`684a5a8b1daa92d5a89d6b47f796b54bcb1a8cac`。Pages反映：https://github.com/T-I-Oak/MyPalette/actions/runs/47782941555 （成功）。
- 公開URL https://t-i-oak.github.io/MyPalette/preview/ をEdge・390×844・Chromiumタッチ・動きを減らす設定で確認した。タイトルの`0.63.0`、ゲーム開始、日付演出後の初日ロール完了、手札4枚、ダイスリスト18面、目標とダイス面の押下中説明・解除後消去が成功した。ページエラー・HTTP 400以上は0。これはSafari実機確認の代替ではない。
- 公開previewの`data/cards.json`・`data/project_info.json`・`data/update_history.json`、指定されたロゴ・サムネイル・絵画画像がHTTP 200。ゲームでも素材読込エラーなし。
- 正式版のindexと参照アセット5件について、公開前後のSHA-256一致を確認した。
- 公開版のオーナー検証は3項目とも確認済み。引継ぎ書は承認済みの終了草案どおりに保存した。
