# CSS変更箇所と検証の対応表

> 最新状態：CSS095-01、0.95.3の作業全体はオーナーが受け入れ済み。レビュー移行の引継ぎ草案も承認済み。以下の過去の判断待ち記録は各時点の経緯であり、現在の状態ではない。強制フォーカス比較は撤回済み。

過去の比較対象: CSS095-01、ブランチ refactor/v0.95-css-responsibilities、修正版0.95.1。現在の修正版は0.95.3。

## 網羅の基準

- HEADの変更前CSSと現在のCSSを構文解析し、変更前のセレクターと宣言が同じファイルから除去・変更された箇所を全件列挙した。対象は123セレクター、202原文宣言。同一セレクターで後勝ちになる重複宣言も原文として数えており、独立した202種類の描画効果という意味ではない。
- 各セレクターを横長・縦長、通常動作・動きを減らす設定へ対応づけた。media条件と下記の非生成条件を除いた478条件について、実ブラウザーで生成・記録したDOMに対応する算出値と位置・寸法を変更前CSS／0.95.1 CSSで比較した。未対応条件は0件、算出値の差がある比較は0件。
- ゲーム・開発者画面の正式生成処理と、既存の操作確認ページを使用した。初期比較器のように、検証側の対応表で質感クラスを一括補う処理は使用していない。
- 通常表示で呼び出されていない共有契約（CSS-021、CSS-064、CSS-101、CSS-102）は、通常画面の実績と分け、製品のCard生成APIまたは明示した共有状態の単体表示で確認した。
- CSS-056・057の破片は、動きを減らす設定ではcardSceneTimeline.jsのenabled条件によって生成されない。通常動作の横長・縦長でanimateCreditLossの実生成を確認した。CSS-094・095のパネル操作はレイアウトAでhiddenになるため、通常の横長Aでの表示・フォーカスを対象外とし、縦長Bで比較した。非生成条件を成功画像として数えていない。
- 算出値・幾何の一致と、PNGの完全一致、オーナーの外観判断を区別する。PNGの画素差が残るケースは自動許容せず画像一覧へ掲載し、提示した画素差についてオーナーの問題なしとの判断を記録した。

## 比較方法と証跡

製品の生成済みDOM・適用中のCSS順・Canvas描画・スクロール位置・hover／active／focus／focus-visibleを採取し、分離ページへ復元した。dialogはopen属性だけでなくモーダル状態も復元する。CSSのアニメーションは同じ時点で静止させ、動的な座標・進捗は採取時の値を共用する。画像と字体の読込を待ち、初回描画後に同じCSSを再適用してから比較する。旧版アプリ全体と新版アプリ全体を別々に起動した比較ではない。

変更したプロパティに加え、色・背景・四辺の線・角丸・outline・影・filter・scrollbar-color・字体・表示・変形・余白・幅高さ・DOMRectを比較する。カスタムプロパティは同じ継承先で描画値へ解決して照合する。描画の差分位置はPNGからRGBA単位で算出し、許容閾値による差分除外はしていない。

- 対象一覧: tmp_css_coverage/inventory.json
- 条件一覧: tmp_css_coverage/requirements.json
- 生成側の変更箇所: tmp_css_coverage/source-sites.json
- 採取DOM: tmp_css_coverage/captures/
- 比較の条件・算出値差・前後PNG: tmp_css_coverage/comparisons/
- [old／new／差分を強調したnewの一覧](../../tmp_css_coverage/review/index.html)

比較の全体画像には、その行以外の部品も含まれる。表の「画像差あり」は当該セレクターの描画に必ず差があるという意味ではなく、そのセレクターを含む全体画像に画素差があることを示す。対象行を検索して該当ケースと差分位置を確認できる。

## CSSセレクター別

| ID | 変更元・セレクター | 宣言 | 条件対応 | 結果・画像 |
| --- | --- | --- | --- | --- |
| CSS-001 | src/cardIcons.css：`.IconConnector` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-001) |
| CSS-002 | src/cardIcons.css：`.IconTooltip` | border、color、background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-002) |
| CSS-003 | src/devtools/cardIcons.css：`.CardIcon.state-editable` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像10件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-003) |
| CSS-004 | src/devtools/cardIcons.css：`.CardIcon.state-editable:hover` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-004) |
| CSS-005 | src/devtools/cardIcons.css：`.EditorDialog` | color、background、border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-005) |
| CSS-006 | src/dice/layout.css：`.DiceSearchBadge` | border-width、border-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像11件・差あり11件](../../tmp_css_coverage/review/index.html#CSS-006) |
| CSS-007 | src/dice/states.css：`.DiceAnchor.state-selected .DiceResultMotion` | filter | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像14件・差あり14件](../../tmp_css_coverage/review/index.html#CSS-007) |
| CSS-008 | src/dice/states.css：`.state-special .texture-artwork` | filter | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像24件・差あり24件](../../tmp_css_coverage/review/index.html#CSS-008) |
| CSS-009 | src/game/card.css：`.PaintingCard` | --painting-frame、--painting-rim | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像142件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-009) |
| CSS-010 | src/game/card.css：`.GalleryCard` | --painting-frame、--painting-rim | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-010) |
| CSS-011 | src/game/card.css：`.PaintingCard[data-grade="B"]` | --painting-frame、--painting-rim | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像95件・差あり42件](../../tmp_css_coverage/review/index.html#CSS-011) |
| CSS-012 | src/game/card.css：`.GalleryCard[data-grade="B"]` | --painting-frame、--painting-rim | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-012) |
| CSS-013 | src/game/card.css：`.PaintingCard[data-grade="C"]` | --painting-frame、--painting-rim | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像95件・差あり42件](../../tmp_css_coverage/review/index.html#CSS-013) |
| CSS-014 | src/game/card.css：`.GalleryCard[data-grade="C"]` | --painting-frame、--painting-rim | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-014) |
| CSS-015 | src/game/card.css：`.PaintingFront` | border、box-shadow、background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-015) |
| CSS-016 | src/game/card.css：`.PaintingBack` | border、box-shadow、color、background、border-color、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像98件・差あり42件](../../tmp_css_coverage/review/index.html#CSS-016) |
| CSS-017 | src/game/card.css：`.PaintingCard[data-card-area="hand"] .PaintingFront` | box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像114件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-017) |
| CSS-018 | src/game/card.css：`.PaintingCard.state-achievable .PaintingFront` | outline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像90件・差あり76件](../../tmp_css_coverage/review/index.html#CSS-018) |
| CSS-019 | src/game/card.css：`.PaintingCard[data-card-area="hand"].state-achievable .PaintingFront::after` | box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像88件・差あり75件](../../tmp_css_coverage/review/index.html#CSS-019) |
| CSS-020 | src/game/card.css：`.PaintingBack::before` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像98件・差あり42件](../../tmp_css_coverage/review/index.html#CSS-020) |
| CSS-021 | src/game/card.css：`.PaintingCardBackOnly .PaintingBack` | box-shadow | 4/4・共有契約の単体表示 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-021) |
| CSS-022 | src/game/card.css：`.PaintingSheet` | border、color、background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-022) |
| CSS-023 | src/game/card.css：`.PaintingGrade` | border、background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-023) |
| CSS-024 | src/game/card.css：`.PaintingArtwork` | border、background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像125件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-024) |
| CSS-025 | src/game/card.css：`.PaintingTab` | --painting-paper、background、color、border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-025) |
| CSS-026 | src/game/card.css：`.PaintingPanel` | --painting-paper、background、color、border-top | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-026) |
| CSS-027 | src/game/card.css：`.PaintingTab[aria-current="step"]` | --painting-paper | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-027) |
| CSS-028 | src/game/card.css：`.PaintingPanel.state-current` | --painting-paper | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-028) |
| CSS-029 | src/game/card.css：`.PaintingTab[aria-selected="true"]` | border-bottom-color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像122件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-029) |
| CSS-030 | src/game/card.css：`.PaintingTab:focus-visible` | outline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり3件](../../tmp_css_coverage/review/index.html#CSS-030) |
| CSS-031 | src/game/card.css：`.PaintingCertificate` | border、background、color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-031) |
| CSS-032 | src/game/card.css：`.PaintingCertificateNumber` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-032) |
| CSS-033 | src/game/card.css：`.PaintingAtelierSignature` | border-top | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-033) |
| CSS-034 | src/game/card.css：`.PaintingBlock` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像121件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-034) |
| CSS-035 | src/game/card.css：`.PaintingBlock.goal` | --block-border、--block-label、--block-text | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像121件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-035) |
| CSS-036 | src/game/card.css：`.PaintingBlock.play` | --block-border、--block-label、--block-text | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像121件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-036) |
| CSS-037 | src/game/card.css：`.PaintingBlock.reward` | --block-border、--block-label、--block-text | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像121件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-037) |
| CSS-038 | src/game/card.css：`.PaintingBlockLabel` | border-inline-end、background、color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像121件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-038) |
| CSS-039 | src/game/card.css：`.PaintingOr` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像13件・差あり8件](../../tmp_css_coverage/review/index.html#CSS-039) |
| CSS-040 | src/game/card.css：`.PaintingOr::before` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像13件・差あり8件](../../tmp_css_coverage/review/index.html#CSS-040) |
| CSS-041 | src/game/card.css：`.PaintingOr::after` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像13件・差あり8件](../../tmp_css_coverage/review/index.html#CSS-041) |
| CSS-042 | src/game/card.css：`.PaintingEmpty` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像121件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-042) |
| CSS-043 | src/game/cardScene.css：`.SceneShippedCanvas::before` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像5件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-043) |
| CSS-044 | src/game/cardScene.css：`.SceneShippedArtwork` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像5件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-044) |
| CSS-045 | src/game/cardScene.css：`.CardSceneCard > .PaintingCard[data-card-area='field'].state-achievable .PaintingFront::after` | box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像24件・差あり15件](../../tmp_css_coverage/review/index.html#CSS-045) |
| CSS-046 | src/game/diceList.css：`.DiceList` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-046) |
| CSS-047 | src/game/diceList.css：`.DiceListRow + .DiceListRow` | border-top-width、border-top-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-047) |
| CSS-048 | src/game/diceList.css：`.DiceListVisual` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-048) |
| CSS-049 | src/game/diceList.css：`.DiceListFace` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-049) |
| CSS-050 | src/game/diceList.css：`.DiceListSections > section` | border-width、border-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-050) |
| CSS-051 | src/game/effectNotices.css：`.EffectNotice` | --painting-paper、background、color、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像9件・差あり5件](../../tmp_css_coverage/review/index.html#CSS-051) |
| CSS-052 | src/game/effectNotices.css：`.PaintingBlock.special` | --block-border、--block-label、--block-text | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-052) |
| CSS-053 | src/game/galleryScreen.css：`.GalleryCard` | --frame-outer、--frame-inner | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-053) |
| CSS-054 | src/game/galleryScreen.css：`.GalleryCard[data-grade="B"]` | --frame-outer、--frame-inner | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-054) |
| CSS-055 | src/game/galleryScreen.css：`.GalleryCard[data-grade="C"]` | --frame-outer、--frame-inner | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-055) |
| CSS-056 | src/game/info.css：`.CreditFragments span` | background | 2/2・横長／縦長・通常／低減 | 算出値差0。[画像2件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-056) |
| CSS-057 | src/game/info.css：`.CreditFragments span:nth-child(even)` | background | 2/2・横長／縦長・通常／低減 | 算出値差0。[画像2件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-057) |
| CSS-058 | src/game/info.css：`.InfoCreditDanger` | filter | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像28件・差あり20件](../../tmp_css_coverage/review/index.html#CSS-058) |
| CSS-059 | src/game/layoutGame.css：`.GameAreaHost` | color、background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像144件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-059) |
| CSS-060 | src/game/palette.css：`.PaletteNotice` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-060) |
| CSS-061 | src/game/palette.css：`.PaletteRerolls` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像132件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-061) |
| CSS-062 | src/game/palette.css：`.RerollCost::after` | background、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像144件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-062) |
| CSS-063 | src/game/play.css：`.PlayCard > .GameCardSlot` | filter | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像32件・差あり16件](../../tmp_css_coverage/review/index.html#CSS-063) |
| CSS-064 | src/game/play.css：`.PlayCard .PaintingCard.state-achievable .PaintingFront::after` | box-shadow | 4/4・共有契約の単体表示 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-064) |
| CSS-065 | src/game/play.css：`.PlayPaintingViewport` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像32件・差あり16件](../../tmp_css_coverage/review/index.html#CSS-065) |
| CSS-066 | src/game/play.css：`.PlayPaintingViewport:focus-visible` | outline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-066) |
| CSS-067 | src/game/recordsScreen.css：`.RecordsScreen` | border-width、border-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-067) |
| CSS-068 | src/game/recordsScreen.css：`.RecordsList` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-068) |
| CSS-069 | src/game/recordsScreen.css：`.RecordsRow + .RecordsRow` | border-top-width、border-top-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-069) |
| CSS-070 | src/game/resultScreen.css：`.ResultGameOver` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-070) |
| CSS-071 | src/game/resultScreen.css：`.ResultJournal` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像17件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-071) |
| CSS-072 | src/game/resultScreen.css：`.JournalViewport.texture-journal-page` | background、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像17件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-072) |
| CSS-073 | src/game/resultScreen.css：`.JournalCoverTitleText::before` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像12件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-073) |
| CSS-074 | src/game/resultScreen.css：`.JournalCoverTitleText::after` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像12件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-074) |
| CSS-075 | src/game/resultScreen.css：`.JournalPainting` | box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像12件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-075) |
| CSS-076 | src/game/resultScreen.css：`.JournalRecap` | border-top | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像16件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-076) |
| CSS-077 | src/game/resultScreen.css：`.JournalDay h2` | border-bottom | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像16件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-077) |
| CSS-078 | src/game/resultScreen.css：`.JournalRepresentative` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-078) |
| CSS-079 | src/game/resultScreen.css：`.JournalThumbnail:focus-visible` | outline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像7件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-079) |
| CSS-080 | src/game/resultScreen.css：`.JournalPainting.state-unavailable` | background、border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像10件・差あり5件](../../tmp_css_coverage/review/index.html#CSS-080) |
| CSS-081 | src/game/resultScreen.css：`.ResultShareConfirm` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-081) |
| CSS-082 | src/ui/layout.css：`.Surface` | border-width、border-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像16件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-082) |
| CSS-083 | src/ui/layout.css：`.FramedSection` | border | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-083) |
| CSS-084 | src/ui/layout.css：`.ScrollThumb` | border-width、border-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像20件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-084) |
| CSS-085 | src/ui/layout.css：`.ScrollBar[aria-orientation="vertical"] > .ScrollThumb::after` | border-block | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像18件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-085) |
| CSS-086 | src/ui/layout.css：`.ScrollBar[aria-orientation="horizontal"] > .ScrollThumb::after` | border-inline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-086) |
| CSS-087 | src/ui/layout.css：`.Button` | border-width、border-style | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像200件・差あり82件](../../tmp_css_coverage/review/index.html#CSS-087) |
| CSS-088 | src/ui/screenLayout/layout.css：`.texture-layout .LayoutContent` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像144件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-088) |
| CSS-089 | src/ui/screenLayout/layout.css：`.texture-layout .LayoutAtelierFloor` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像144件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-089) |
| CSS-090 | src/ui/screenLayout/layout.css：`.texture-layout .LayoutCorkBoard` | background、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像94件・差あり41件](../../tmp_css_coverage/review/index.html#CSS-090) |
| CSS-091 | src/ui/screenLayout/layout.css：`.texture-layout .LayoutCorkBoard::after` | border、border-top-color、border-left-color、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像94件・差あり41件](../../tmp_css_coverage/review/index.html#CSS-091) |
| CSS-092 | src/ui/screenLayout/layout.css：`.LayoutAreaName` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像94件・差あり41件](../../tmp_css_coverage/review/index.html#CSS-092) |
| CSS-093 | src/ui/screenLayout/layout.css：`.texture-layout` | color、--area-fill | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像188件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-093) |
| CSS-094 | src/ui/screenLayout/layout.css：`.texture-layout .PanelToggle` | color、background、border | 2/2・横長／縦長・通常／低減 | 算出値差0。[画像63件・差あり44件](../../tmp_css_coverage/review/index.html#CSS-094) |
| CSS-095 | src/ui/screenLayout/layout.css：`.PanelToggle:focus-visible` | outline | 2/2・横長／縦長・通常／低減 | 算出値差0。[画像2件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-095) |
| CSS-096 | src/ui/settings.css：`.SettingsDialog` | color、border、scrollbar-color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像12件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-096) |
| CSS-097 | src/ui/settings.css：`.SettingsDialog :focus-visible` | box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像8件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-097) |
| CSS-098 | src/ui/settings.css：`.SettingsDialog::-webkit-scrollbar-track` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-098) |
| CSS-099 | src/ui/settings.css：`.SettingsDialog::-webkit-scrollbar-thumb` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-099) |
| CSS-100 | src/ui/settings.css：`.SettingsFooter` | border-top | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像12件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-100) |
| CSS-101 | src/ui/states.css：`.texture-label-inverse.state-consumed` | background | 4/4・共有契約の単体表示 | 算出値差0。[画像8件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-101) |
| CSS-102 | src/ui/states.css：`.state-consumed .texture-label-inverse` | background | 4/4・共有契約の単体表示 | 算出値差0。[画像8件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-102) |
| CSS-103 | src/ui/states.css：`.texture-frame.state-framed` | border-color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-103) |
| CSS-104 | src/ui/states.css：`.texture-clear.state-selected` | border-color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり4件](../../tmp_css_coverage/review/index.html#CSS-104) |
| CSS-105 | src/ui/states.css：`.texture-paper-muted.state-current` | border-color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像6件・差あり6件](../../tmp_css_coverage/review/index.html#CSS-105) |
| CSS-106 | src/ui/states.css：`.Button.texture-raised.state-selected:not(:disabled)` | color、background、border-color、--ui-raised-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像30件・差あり10件](../../tmp_css_coverage/review/index.html#CSS-106) |
| CSS-107 | src/ui/states.css：`.texture-raised:disabled` | color、background、border-color、--ui-raised-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像146件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-107) |
| CSS-108 | src/ui/states.css：`.TitleMenuButton:disabled .texture-raised` | color、background、border-color、--ui-raised-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像5件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-108) |
| CSS-109 | src/ui/states.css：`.Button.state-attention` | box-shadow、outline | 2/2・(prefers-reduced-motion: reduce) | 算出値差0。[画像4件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-109) |
| CSS-110 | src/ui/states.css：`.Button.texture-raised.state-attention:focus-visible` | --ui-raised-shadow | 2/2・(prefers-reduced-motion: reduce) | 算出値差0。[画像2件・差あり2件](../../tmp_css_coverage/review/index.html#CSS-110) |
| CSS-111 | src/ui/states.css：`.state-achievable` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像90件・差あり76件](../../tmp_css_coverage/review/index.html#CSS-111) |
| CSS-112 | src/ui/textures.css：`.texture-journal-page` | border-radius | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像144件・差あり80件](../../tmp_css_coverage/review/index.html#CSS-112) |
| CSS-113 | src/ui/titleScreen.css：`.TitleScreen` | background、color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-113) |
| CSS-114 | src/ui/titleScreen.css：`.TitleRoom` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-114) |
| CSS-115 | src/ui/titleScreen.css：`.TitleSign img` | filter | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-115) |
| CSS-116 | src/ui/titleScreen.css：`.TitleMenuButton` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-116) |
| CSS-117 | src/ui/titleScreen.css：`.TitleFrame` | border、background、box-shadow | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-117) |
| CSS-118 | src/ui/titleScreen.css：`.TitleFrame img` | outline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-118) |
| CSS-119 | src/ui/titleScreen.css：`.TitleMenuButton:disabled:not(.state-preparing) .TitleFrame` | filter | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像4件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-119) |
| CSS-120 | src/ui/titleScreen.css：`.TitleScreen :focus-visible` | outline | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像12件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-120) |
| CSS-121 | src/ui/titleScreen.css：`.TitleNotice` | background | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像9件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-121) |
| CSS-122 | src/ui/titleScreen.css：`.TitleMetadata a` | color | 4/4・横長／縦長・通常／低減 | 算出値差0。[画像45件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-122) |
| CSS-123 | src/ui/titleScreen.css：`.TitleRoom` | background-image | 2/2・(orientation: portrait) | 算出値差0。[画像20件・差あり0件](../../tmp_css_coverage/review/index.html#CSS-123) |

## 生成側の差分

以下はクラス追加・置換を行った生成箇所の全件。共通形状の質感付与は利用画面でも同じCSS契約を参照する。CSS欄は上のセレクター別比較への対応であり、すべてのボタン文言・ゲーム進行の組合せを総当たりしたという意味ではない。二つの説明表示生成経路（cardIcons.jsのテンプレート生成と通常生成）も個別に対象とした。

| ID | ファイル | 変更した生成式 | 対応CSS |
| --- | --- | --- | --- |
| JS-001 | src/cardIcons.js | `tip.className = 'IconTooltip ${value.kind ? 'PaintingIconDetails' : 'EffectDetails'} texture-paper texture-bordered texture-text';` | CSS-002 |
| JS-002 | src/cardIcons.js | `tooltip = document.createElement('div'); tooltip.className = 'IconTooltip texture-paper texture-bordered texture-text';` | CSS-002 |
| JS-003 | src/dev.js | `const back = document.createElement('button'); back.tabIndex = -1; back.className = 'Button texture-raised texture-focus SettingsBack texture-bordered'; back.textContent = '入口へ戻る';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-004 | src/dev.js | `const menu = document.createElement('section'); menu.className = 'GameMenu Surface texture-paper texture-bordered';` | CSS-082 |
| JS-005 | src/dev.js | `const editor = document.createElement('button'); editor.tabIndex = -1; editor.className = 'Button texture-raised texture-focus texture-bordered'; editor.textContent = 'カード設定を開く';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-006 | src/dev.js | `const icons = document.createElement('button'); icons.tabIndex = -1; icons.className = 'Button texture-raised texture-focus texture-bordered'; icons.textContent = '共通アイコン確認を開く';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-007 | src/devtools/cardIcons.js | `node.tabIndex = -1; node.setAttribute('role', 'button'); node.classList.add('state-editable', 'texture-editable');` | CSS-003、CSS-004 |
| JS-008 | src/devtools/cardIcons.js | `if (i && goal.join === 'or') row.append(el('\|', 'IconConnector texture-subdued'));` | CSS-001 |
| JS-009 | src/dice/DiceScene.js | `const motion = document.createElement('div'); motion.className = 'DiceResultMotion texture-selected-outline';` | CSS-007 |
| JS-010 | src/dice/DiceScene.js | `const searchBadge=document.createElement('div');searchBadge.className='DiceSearchBadge texture-floating texture-bordered';searchBadge.hidden=true;searchBadge.setAttribute('role','img');` | CSS-006 |
| JS-011 | src/editor.js | `const item = el('button', text, 'Button texture-raised texture-bordered'); item.type = 'button';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-012 | src/editor.js | `const overview = el('section', undefined, 'Overview Surface texture-paper texture-bordered');` | CSS-082 |
| JS-013 | src/editor.js | `const evaluationScreen = el('section', undefined, 'EvaluationScreen Surface texture-paper texture-bordered');` | CSS-082 |
| JS-014 | src/editor.js | `const sidebar = el('nav', undefined, 'CardList Surface texture-paper texture-bordered'); sidebar.setAttribute('aria-label', 'カード一覧');` | CSS-082 |
| JS-015 | src/editor.js | `const detail = el('section', undefined, 'CardDetail Surface texture-paper texture-bordered');` | CSS-082 |
| JS-016 | src/editor.js | `const dialog = el('dialog', undefined, 'EditorDialog Surface texture-paper texture-scrim-backdrop texture-text texture-bordered');` | CSS-005、CSS-082 |
| JS-017 | src/game/Card.js | `const back = make('div', 'PaintingBack texture-foil');` | CSS-016、CSS-020、CSS-021 |
| JS-018 | src/game/Card.js | `constructor(id, element = make('article', 'PaintingCard texture-graded')) {` | CSS-009、CSS-011、CSS-013、CSS-017、CSS-018、CSS-019、CSS-021、CSS-045、CSS-064 |
| JS-019 | src/game/Card.js | `const front = make('div', 'PaintingFront texture-laminated');` | CSS-015、CSS-017、CSS-018、CSS-019、CSS-045、CSS-064 |
| JS-020 | src/game/Card.js | `const sheet = make('div', 'PaintingSheet texture-paper-message texture-bordered');` | CSS-022 |
| JS-021 | src/game/Card.js | `header.append(make('span', 'PaintingGrade texture-rimmed', this.id[0]), title);` | CSS-023 |
| JS-022 | src/game/Card.js | `const panel = make('div', 'PaintingPanel texture-tab-panel');` | CSS-026、CSS-028 |
| JS-023 | src/game/Card.js | `const tab = make('button', 'PaintingTab texture-tabbed', label);` | CSS-025、CSS-027、CSS-029、CSS-030 |
| JS-024 | src/game/Card.js | `const node = make('span', 'PaintingEmpty texture-subdued', '—');` | CSS-042 |
| JS-025 | src/game/Card.js | `const separator = make('div', 'PaintingOr texture-alternative-rule', 'or');` | CSS-039、CSS-040、CSS-041 |
| JS-026 | src/game/cardActions.js | `button.className = 'Button texture-raised texture-bordered'; button.dataset.gameAction = '';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-027 | src/game/cardDetail.js | `button.className = 'Button texture-raised texture-bordered'; bindText(button, () => gameText('close'));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-028 | src/game/cardScene.js | `canvas.className = 'SceneShippedCanvas texture-canvas-edge';` | CSS-043 |
| JS-029 | src/game/cardScene.js | `image.className = 'SceneShippedArtwork texture-primed';` | CSS-044 |
| JS-030 | src/game/confirmation.js | `button.className = 'Button texture-raised texture-bordered'; bindText(button, () => gameText(label));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-031 | src/game/creditLossMotion.js | `burst.className = 'CreditFragments texture-fragments';` | CSS-056、CSS-057 |
| JS-032 | src/game/diceList.js | `panel.className = 'DiceList texture-tinted texture-modal-shadow texture-heavy-outline'; panel.hidden = true;` | CSS-046、CSS-047、CSS-048、CSS-049、CSS-050 |
| JS-033 | src/game/diceList.js | `const section = document.createElement('section'); section.className = 'DiceListSection FramedSection texture-frame texture-divided state-framed texture-bordered';` | CSS-083 |
| JS-034 | src/game/diceList.js | `const content = document.createElement('div'); content.className = 'DiceListSections texture-section-outline';` | CSS-050 |
| JS-035 | src/game/diceList.js | `candidates.className = 'DiceListCandidates FramedSection texture-frame texture-divided state-framed texture-bordered'; candidates.hidden = true;` | CSS-083 |
| JS-036 | src/game/diceList.js | `const row = document.createElement('div'); row.className = 'DiceListRow texture-row-divider'; row.dataset.candidateId = option.id;` | CSS-047 |
| JS-037 | src/game/diceList.js | `const node = document.createElement('div'); node.className = 'DiceListRow texture-row-divider'; node.dataset.dieId = die.id;` | CSS-047 |
| JS-038 | src/game/effectNotices.js | `node.classList.add('EffectNotice', 'texture-notification', 'texture-paper'); node.dataset.noticeId = event.id;` | CSS-051 |
| JS-039 | src/game/galleryScreen.js | `const choice = createElement('button', 'Button texture-raised GallerySizeButton texture-bordered');` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-040 | src/game/galleryScreen.js | `const card = createElement('article', 'GalleryCard texture-graded'); card.dataset.cardId = id; card.dataset.grade = id[0];` | CSS-010、CSS-012、CSS-014、CSS-053、CSS-054、CSS-055 |
| JS-041 | src/game/galleryViewer.js | `const frame = createElement('div', 'GalleryCard GalleryZoomFrame texture-graded'); frame.dataset.grade = id[0];` | CSS-010、CSS-012、CSS-014、CSS-053、CSS-054、CSS-055 |
| JS-042 | src/game/handPresentation.js | `const selectionNotice = document.createElement('div'); selectionNotice.className = 'HandSelectionNotice Surface texture-paper texture-bordered';` | CSS-082 |
| JS-043 | src/game/infoPresentation.js | `image.classList.toggle('texture-danger-outline', danger);` | CSS-058 |
| JS-044 | src/game/infoPresentation.js | `const day = element('div', 'InfoDay texture-journal-page JournalPage');` | CSS-112 |
| JS-045 | src/game/layoutPresentation.js | `const host = document.createElement('div'); host.className = 'GameAreaHost texture-area-paper'; host.dataset.gameArea = id;` | CSS-059 |
| JS-046 | src/game/paintingArtworkElement.js | `art.className = 'PaintingArtwork texture-paper texture-outlined';` | CSS-024 |
| JS-047 | src/game/paintingBlock.js | `const row = document.createElement('div'); row.className = 'PaintingBlock texture-coded ' + kind;` | CSS-034、CSS-035、CSS-036、CSS-037、CSS-038、CSS-052 |
| JS-048 | src/game/paintingBlockIcon.js | `const label = document.createElement('span'); label.className = 'PaintingBlockLabel texture-coded-label';` | CSS-038 |
| JS-049 | src/game/paintingCertificate.js | `const certificate = make('div', 'PaintingCertificate texture-paper-message texture-bordered');` | CSS-031、CSS-032 |
| JS-050 | src/game/paintingCertificate.js | `const signature = make('span', 'PaintingAtelierSignature texture-fine-rule');` | CSS-033 |
| JS-051 | src/game/paintingCertificate.js | `certificate.append(make('span', 'PaintingCertificateNumber texture-subdued', id),` | CSS-032 |
| JS-052 | src/game/palettePresentation.js | `rerolls.className = 'PaletteRerolls texture-text-outline texture-text'; rerolls.setAttribute('role', 'img'); rerolls.hidden = true;` | CSS-061 |
| JS-053 | src/game/palettePresentation.js | `const searchNotice = document.createElement('output'); searchNotice.className = 'PaletteSearchNotice Surface texture-floating texture-bordered';` | CSS-082 |
| JS-054 | src/game/palettePresentation.js | `openList.className = 'Button DiceListOpen texture-raised texture-bordered'; bindAttribute(openList, 'aria-label', () => gameText(openList.getAttribute('aria-expanded') === 'true' ? 'closeDiceList' : 'openDiceList'));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-055 | src/game/palettePresentation.js | `const notice = document.createElement('div'); notice.className = 'PaletteNotice Surface texture-floating texture-bordered texture-text';` | CSS-060、CSS-082 |
| JS-056 | src/game/palettePresentation.js | `retry.className = 'Button texture-raised texture-bordered'; bindText(retry, () => gameText('reload'));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-057 | src/game/palettePresentation.js | `button.className = 'Button PaletteEffectConfirm texture-raised state-attention texture-bordered';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-058 | src/game/palettePresentation.js | `button.className = 'Button texture-raised texture-bordered';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-059 | src/game/palettePresentation.js | `const cost = document.createElement('span'); cost.className = 'RerollCost texture-struck'; cost.setAttribute('aria-hidden', 'true');` | CSS-062 |
| JS-060 | src/game/playPresentation.js | `const info = document.createElement('div'); info.className = 'PlayCard texture-softened';` | CSS-063、CSS-064 |
| JS-061 | src/game/playPresentation.js | `const viewport = document.createElement('button'); viewport.type = 'button'; viewport.tabIndex = -1; viewport.className = 'PlayPaintingViewport texture-success-focus';` | CSS-065、CSS-066 |
| JS-062 | src/game/recordsScreen.js | `const screen = createElement('section', 'RecordsScreen texture-cork-board texture-wide-border');` | CSS-067 |
| JS-063 | src/game/recordsScreen.js | `const list = createElement('div', 'RecordsList texture-tinted texture-bordered');` | CSS-068 |
| JS-064 | src/game/recordsScreen.js | `const headings = createElement('div', 'RecordsRow RecordsHeadings texture-label-inverse texture-row-divider');` | CSS-069 |
| JS-065 | src/game/recordsScreen.js | `const node = createElement('article', 'RecordsRow texture-row-divider'); node.dataset.order = entry.order;` | CSS-069 |
| JS-066 | src/game/recordsScreen.js | `const canvas = createElement('button', 'RecordPainting GalleryCard texture-graded');` | CSS-010、CSS-012、CSS-014、CSS-053、CSS-054、CSS-055 |
| JS-067 | src/game/resultCover.js | `const titleText = document.createElement('span'); titleText.className = 'JournalCoverTitleText texture-pencil-heading';` | CSS-073、CSS-074 |
| JS-068 | src/game/resultCover.js | `const image = document.createElement('img'); image.className = 'JournalPainting texture-paper-shadow';` | CSS-075、CSS-080 |
| JS-069 | src/game/resultJournal.js | `const panel = createElement('section', 'ResultJournal texture-text');` | CSS-071 |
| JS-070 | src/game/resultJournal.js | `const body = createElement('div', 'JournalBody'), viewport = createElement('div', 'JournalViewport texture-journal-page texture-bound-paper JournalPage');` | CSS-072、CSS-112 |
| JS-071 | src/game/resultJournal.js | `const recap = createElement('div', 'JournalRecap texture-strong-rule'); content.append(recap);` | CSS-076 |
| JS-072 | src/game/resultJournal.js | `const section = createElement('section', 'JournalDay texture-heading-rule'), heading = createElement('h2', '');` | CSS-077 |
| JS-073 | src/game/resultJournal.js | `thumbnail = createElement('button', 'JournalThumbnail texture-focus-ring'); thumbnail.type = 'button'; thumbnail.tabIndex = -1;` | CSS-079 |
| JS-074 | src/game/resultJournal.js | `const badge = createElement('span', 'JournalRepresentative texture-journal-representative texture-bordered');` | CSS-078 |
| JS-075 | src/game/resultJournal.js | `const footer = createElement('div', 'JournalActions'), share = createElement('button', 'Button texture-raised texture-bordered'), exit = createElement('button', 'Button texture-raised texture-bordered');` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-076 | src/game/resultScreen.js | `message = document.createElement('div'); message.className = 'ResultGameOver texture-inverse'; message.textContent = 'GAME OVER';` | CSS-070 |
| JS-077 | src/game/resultShareConfirm.js | `const dialog = document.createElement('section'); dialog.className = 'ResultShareConfirm texture-share-paper texture-heavy-outline';` | CSS-081 |
| JS-078 | src/game/resultShareConfirm.js | `button.type = 'button'; button.tabIndex = -1; button.className = 'Button texture-raised texture-bordered';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-079 | src/game/resultShareImage.js | `const paper = document.createElement('div'); paper.className = 'JournalViewport texture-journal-page ResultSharePaper texture-bound-paper JournalPage';` | CSS-072、CSS-112 |
| JS-080 | src/game/translatedButton.js | `const button = createElement('button', 'Button texture-raised texture-bordered');` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-081 | src/game/view.js | `const node = el('button', text, 'Button texture-raised texture-bordered'); node.type = 'button'; node.disabled = disabled;` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-082 | src/icons/lab.js | `const back=element('button','Button texture-raised texture-bordered','入口へ戻る');back.addEventListener('click',home);` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-083 | src/icons/lab.js | `const previous=element('button','Button texture-raised texture-bordered','前のアイコン');const next=element('button','Button texture-raised texture-bordered','次のアイコン');` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-084 | src/icons/lab.js | `const panel=element('section','IconPreview Surface texture-bordered ${texture}');panel.append(element('h3','',label));` | CSS-082 |
| JS-085 | src/ui/createSettings.js | `button.className = 'Button SettingsButton texture-raised texture-bordered';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-086 | src/ui/createSettings.js | `dialog.className = 'SettingsDialog texture-paper texture-scrollable-paper';` | CSS-096、CSS-097、CSS-098、CSS-099 |
| JS-087 | src/ui/createSettings.js | `choice.className = 'Button SettingsLanguage texture-raised texture-bordered';` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-088 | src/ui/createSettings.js | `choice.className = 'Button SettingsAlignmentChoice texture-raised texture-bordered'; choice.dataset.alignment = String(value);` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-089 | src/ui/createSettings.js | `reset.className = 'Button SettingsReset texture-danger texture-bordered'; bindText(reset, () => gameText('resetRecords'));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-090 | src/ui/createSettings.js | `action.className = 'Button texture-bordered ${className} ${accept ? 'texture-danger' : 'texture-raised'}'; bindText(action, () => gameText(label));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-091 | src/ui/createSettings.js | `closeButton.className = 'Button SettingsClose texture-raised texture-bordered'; bindText(closeButton, () => gameText('close'));` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-092 | src/ui/createSettings.js | `const footer = document.createElement('div'); footer.className = 'SettingsFooter texture-fine-rule'; footer.append(closeButton);` | CSS-100 |
| JS-093 | src/ui/createTitleScreen.js | `const screen = element('section', 'TitleScreen texture-dark-room');` | CSS-113、CSS-120 |
| JS-094 | src/ui/createTitleScreen.js | `const room = element('div', 'TitleRoom texture-room-image');` | CSS-114、CSS-123 |
| JS-095 | src/ui/createTitleScreen.js | `const heading = element('h1', 'TitleSign texture-sign-shadow');` | CSS-115 |
| JS-096 | src/ui/createTitleScreen.js | `const notice = element('p', 'TitleNotice GameBrowserText texture-dark-paper');` | CSS-121 |
| JS-097 | src/ui/createTitleScreen.js | `const footer = element('footer', 'TitleMetadata texture-inherited-link');` | CSS-122 |
| JS-098 | src/ui/createTitleScreen.js | `const button = element('button', 'TitleMenuButton texture-bare-control');` | CSS-108、CSS-116、CSS-119 |
| JS-099 | src/ui/createTitleScreen.js | `const frame = element('span', 'TitleFrame texture-wooden');` | CSS-117、CSS-118、CSS-119 |
| JS-100 | src/ui/createTitleScreen.js | `const plaque = element('span', 'TitlePlaque Button texture-raised texture-bordered', label);` | CSS-087、CSS-106、CSS-109、CSS-110 |
| JS-101 | src/ui/screenLayout/CanvasArea.js | `label.className = 'LayoutAreaName texture-text-outline texture-text';` | CSS-092 |
| JS-102 | src/ui/screenLayout/createLayoutScreen.js | `button.classList.add('texture-focus-ring');` | CSS-095 |
| JS-103 | src/ui/scrollBar.js | `thumb.className = 'ScrollThumb texture-grip ${thumbTexture}';` | CSS-084、CSS-085、CSS-086 |

## この追加確認で見つけた修正

- 通知の枠色: 質感層へ移したborder指定が既存paperの枠色を上書きしていた。texture-notificationに元の基本境界色を明示し、正式入口の外観を維持した。
- 説明ポップアップ: テンプレートリテラルの生成経路にtexture-bordered・texture-textが付いていなかった。通常生成と同じ契約を明示した。
- 上記を0.95.1で修正した。checkEffectCommonUiには説明枠の1px線・色・面と通知の枠色の期待値を追加し、確認ページのCSS読み込み順も正式入口と同じ順序へ合わせた。

## 判定の限界と状態

全変更セレクターに対応する比較は揃ったが、全端末・全ブラウザー・任意の状態組合せを網羅したという主張はしない。Safari実機は未確認。合成状態・API単体契約・正常進行を区別して記録している。画像の微小差は全体画像と拡大・強調画像を提示し、提示した画素差はオーナーが問題なしと判断した。DOM静止復元ではWebGL描画が欠ける場合があり、実画面全体の再現・WebGLを含む外観確認とは区別する。この比較を提示した時点では作業全体の受け入れ・フェーズ終了・コミットは未承認だった。その後0.95.2の引継ぎ草案が承認され、終了コミット4c66f88を保存したが、レビューで実装へ差し戻された。現在は0.95.3の実装中であり、作業全体の受け入れは未確認。


## 0.95.2：フォーカス禁止の是正

オーナーから「フォーカスは使用禁止がルールです」と指摘を受けた。targeted2-0029を含む強制フォーカスの比較は正常状態の網羅性の根拠から撤回する。上記0.95.1の件数は過去の実行記録であり、禁止状態の受け入れを意味しない。

ゲーム側のfocus/focus-visible装飾と専用クラスを削除し、設定確認の明示的focus()を除去した。正式入口で操作部品の既定マウスフォーカスとプログラムによるフォーカス残留を防止する。入力欄・選択欄・編集領域と開発者画面の入力フォーカスは維持する。checkAttentionの禁止状態を期待する検査を廃止し、選択状態と注目枠の共存は維持する。checkBrowserInteractionにはタップ実行、フォーカス拒否、Tab対象外、入力例外の実ブラウザー検査を追加した。

0.95.2のnpm run verifyは成功。456テスト、ビルド、正式ビルドの起動・日進行・再開、フォーカス禁止を含むブラウザー操作検査がすべてpassed。結果: `tmp_verification/2026-12-24T13-09-16-123Z-13608/result.json`。検証サーバーの終了もpassed。Safari実機は未検証。

checkAttention.cjsも成功。注目表示と選択・無効の共存、動作設定切替、取得・返却・適用・詳細・ダイス・日終了・解除、A/B・狭い画面を確認した。


## 0.95.3の最終検証と受け入れ依頼（提示時点の記録）

- 必須コマンド: npm.cmd run verify。Node v25.6.1、Windows、外部Playwright、Edge 159.0.4402.55、productionモード。実URL: http://127.0.0.1:56580/MyPalette/。
- 結果: 全456テスト、本番ビルド、本番起動、本番入力制御がすべてpassed。cleanupもpassed、専用サーバーは停止済み。
- 証跡: `tmp_verification/2026-12-24T14-03-44-858Z-47412/result.json`および同フォルダーの工程ログ。
- 追加確認: `tmp_css0953_structure.json`で、CSSの変更が同一定義・空ブロック・未使用規則の削除だけであること、最終定義の適用順序、未使用確認、仕様表のヘッダーとフォーカス契約を確認した。git diff --checkと版の整合も成功。隣接共通リポジトリに変更なし。保存済みカード設定・評価データの変更なし。
- 今回の修正は仕様書・記録整備と有効宣言を変えないCSS整理であり、追加の画面変更はない。既存の画像差分への判断は再依頼しない。WebGL静止復元の制約とSafari実機未検証は継続する。
- CSS095-01、refactor/v0.95-css-responsibilities、0.95.3の作業全体（MP80-11・MP80-12、通知・説明枠修正、フォーカス禁止是正、今回のレビュー指摘対応）の受け入れを明示的に依頼する。現在はその判断待ち。R2の記録不整合は是正したが、作業全体の判断は未取得とする。引継ぎ草案の提示・保存・終了コミットは未実施。


## 最終判断：CSS095-01、0.95.3の作業全体を受け入れ

レビュー指摘R2への対応として、CSS095-01の作業全体（MP80-11・MP80-12、枠修正、フォーカス禁止是正、今回のレビュー指摘対応）を0.95.3として受け入れることと、提示したレビュー移行の引継ぎ草案を承認することを明示して依頼した。オーナーは直後に「ok」と回答した。作業全体の受け入れと引継ぎ草案の承認を取得済み。条件の指定はない。以前の開始合意等を拡張した判断ではない。

承認された草案と同一内容をphase_handover.mdへ保存し、終了コミットを行う。未承認・判断待ち・未保存という過去の記録は最新状態を表さない。レビュー報告はレビュー担当の記録として変更しない。次担当は本節と実装報告冒頭の最新状態を参照する。
