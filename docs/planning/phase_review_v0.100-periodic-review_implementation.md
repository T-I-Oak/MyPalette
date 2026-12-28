# My Palette v0.100 定期見直し 実装報告

## 変更内容

- 文書: spec 08〜25検証節の定型文から整理経緯と否定形を除去した。`docs/testing/03.browser_catalog.md`・`05.migration.md`・`07.test_review.md`（移管表を含む経緯記録）を削除し、現在の契約は01・04・06へ寄せ、参照元を整合させた。第3スコープの定義はdocs/testingから除去し、バックログMP96-01へ移した。01・04・06・`docs/02.verification_workflow.md`・`scripts/verification.md`の「未実装」「後続スコープ」等の否定形と時点依存文を除去した。
- 文書: `docs/01.development.md`構成一覧に`docs/testing/`を追加した。spec/11の章構成を並べ替え検証節を末尾へ移した。stateクラス11件（共通2件はspec/11、機能固有9件は各spec）を記載した。`paintingArtworkElement.js`をspec/23へ名指しした。spec/08のアイコン説明をポインター専用の現行契約へ揃えた。spec/16の`state-leaving`記述とspec/21の設定破棄記述を実装に合わせた。
- バックログ: MP96-01を残作業（自動選定A01〜A06）だけに書き直した。分割はせず、着手時の計画で3〜5程度に分割する旨を明記した。新規にMP100-01（テスト関係を1件に集約: flaky、Playwright不在の終了値、always純計算混在、宣言files、軽微整理）、MP100-02（不要コードと置き場所の残り）、MP100-03（DOMヘルパー共通化の取り残し）を記録した。CSS自動検証（T-3）は記録していない。
- ソースS-1: 質感クラスが機能クラス名の列挙なしに効く形へ寄せた。`texture-row-divider`は隣接する同質感行の条件へ、`texture-section-outline`・`texture-softened`は子要素条件へ、`texture-heading-rule`は見出し要素自体への付与へ、選択・達成条件は状態クラス（`state-selected`・`state-achievable`）へ、タイトルメニューのhover/active/disabledはbutton要素条件へ置換した。`texture-graded`の2ブロックを統合し、`.texture-layout`の二重定義を解消した。`texture-foil`の裏面条件は既存のパラメーター方式（`--foil-edge-x`）へ寄せた。
- ソースS-2: `.DiceViewport`を製品CSSから削除し宣言を検証フィクスチャ側へ移した。`state-leaving`付与、export `dieFaceIcon`・`handButtonCenter`と対応テスト・モックを削除した。
- ソースS-4: 設定画面の破棄をやめた。`createSettings`の`dispose`自体を削除し（戻り値は`{ button, dialog, attachTo }`）、不要になったAbortControllerと購読解除の保持も削除した。main.jsのHMR時`settingsUI.dispose()`呼び出しを削除し、共通ライブラリの未公開フィールド`_i18nUnsubscribe`への依存を無くした。テストのモックと破棄後assertionを整合させた。

## 判断点・例外

- S-1で残した複合質感: `texture-layout`の子部品名、`texture-beveled-frame > .FrameEdge`、`.ScrollBar … > .texture-grip`、`.Button.texture-raised.state-selected`は、spec/11でも部品契約として書かれているため触っていない。
- S-4のHMR重複: `import.meta.hot.accept`はどこにもないため更新は通常フルリロードになり、設定ボタン／ダイアログが重複する経路はない想定である。仮にモジュール置換だけが起きる環境では旧ボタンが残るが、タイトル画面・レイアウト画面も破棄されていないため設定だけの問題ではなく、暫定対応は入れていない。
- spec/08の編集アイコンEnter/Space・ダイアログEscapeは開発者画面の実物に存在するため残した。ポインター専用化したのはアイコン説明ツールチップのみである。
- 削除ファイル3件（testing/03・05・07）はsnapshot pushでは削除できないため、別途delete_fileで削除する。

## 検証済み範囲

- `npm test`（always全件）、`npm run test:spec`、`npm run verify -- --full`、`npm run build`がいずれも合格した。実行はChromiumシム経由で、既定のEdgeではない。
- 横展開検索で「旧check／未実装／第3スコープ／state-leaving／_i18nUnsubscribe／DiceViewport／dieFaceIcon／handButtonCenter」の残存がdocs・src・tests・scriptsにないことを確認した。削除対象3ファイルへの参照も残っていない。

## 未確認点

- S-1の見た目確認は未実施である。特にタイトルメニューのホバー／押下／無効、達成光彩、手札の影、ダイスリスト・記録の区切り線は実機確認の対象として残る。
- Edge・オーナーPCでのverify --full完走と所要時間は未確認である。flaky（MP100-01）の再現有無も未確認である。
- 実機・Safariでの表示、HMR時の設定画面の挙動は未確認である。
