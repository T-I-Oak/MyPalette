import { createSettings } from './ui/createSettings.js';
import { refreshLocalized, bindText } from './ui/localization.js';
import { gameText } from './game/gameMessages.js';
import { getActiveLanguage, onLanguageChange } from '../../GameWorksOAK/src/lib/core/i18n.js';
import { initializeAppVersion } from './version.js';
import { createTitleScreen } from './ui/createTitleScreen.js';
import { preventBrowserZoom, preventBrowserContextMenu } from './ui/browserInteraction.js';
import './ui/browserInteraction.css';
import { titleMenuEntries } from './ui/title/menuEntries.js';
import { createLayoutScreen } from './ui/screenLayout/createLayoutScreen.js';
import { loadSettings } from './settingsStorage.js';
import { loadResultGraphics } from './dice/resultGraphics.js';
import { gameIssues } from './game/engine.js';
import { mountGame } from './game/view.js';
import { createLayoutPresentation } from './game/layoutPresentation.js';
import { createResultScreen } from './game/resultScreen.js';
import { loadGalleryRecords, saveGalleryResult } from './game/galleryRecords.js';
import { createGalleryScreen } from './game/galleryScreen.js';
import { createRecordsScreen } from './game/recordsScreen.js';
import './ui/theme.css';
import './ui/layout.css';
import './ui/textures.css';
import './ui/states.css';
import './ui/screenLayout/layout.css';

const version = initializeAppVersion();
let applicationDisposed = false;
const settingsUI = createSettings(document.body, { isGameInProgress: () => Boolean(activeGame && activeGame.session.game.state.phase !== 'finished'), onRecordsReset() {
    if (recordsScreen || galleryScreen || collectionPending) {
        collectionRequest++; collectionPending = false; showTitle();
    } else {
        const preparing = startButton.disabled;
        refreshMenu(); setPreparing(preparing);
    }
} });
const unsubscribeLanguage = onLanguageChange(() => {
    document.documentElement.lang = getActiveLanguage();
    refreshLocalized(document.body);
});
document.documentElement.lang = getActiveLanguage();
const disposeBrowserZoom = preventBrowserZoom(document.body);
const disposeBrowserContextMenu = preventBrowserContextMenu(document.body);
if (import.meta.hot) import.meta.hot.dispose(() => {
    applicationDisposed = true;
    disposeGame();
    activePresentation?.dispose(); activePresentation = null;
    unsubscribeLanguage();
    settingsUI.dispose();
    disposeBrowserZoom();
    disposeBrowserContextMenu();
});
const root = document.querySelector('#layout-screen');
const layoutScreen = createLayoutScreen(root, document.querySelector('#panel-toggle'));
const gameLayout = root.querySelector('.LayoutContent');
let startupMessage = '';
const { screen: title, notice, setMenuItems } = createTitleScreen(version);
const menuActions = { start, gallery: openGallery, records: openRecords };
let menuItems = [], startButton, galleryScreen, recordsScreen, collectionRequest = 0, collectionPending = false;
function refreshMenu() {
    const records = loadGalleryRecords();
    menuItems = setMenuItems(titleMenuEntries.filter(entry => entry.unlocked || ['records', 'gallery'].includes(entry.id) && records.unlocked)
        .map(entry => ({ ...entry, onSelect: menuActions[entry.id] })));
    startButton = menuItems[0].button;
}
bindText(notice, () => startupMessage ? gameText(startupMessage) : '');

function setPreparing(preparing) {
    for (const { button } of menuItems) button.disabled = preparing;
    startButton.classList.toggle('state-preparing', preparing);
}

root.append(title);
let activeGame, activePresentation, resultScreen;
function disposeGame() {
    recordsScreen?.dispose(); recordsScreen = null;
    galleryScreen?.dispose(); galleryScreen = null;
    settingsUI.attachTo(null);
    resultScreen?.dispose(); resultScreen = null;
    activeGame?.dispose(); activeGame = null;
}

function openRecords() {
    return openCollection('records');
}

function showTitle() {
    disposeGame();
    settingsUI.attachTo(null);
    gameLayout.hidden = true;
    title.hidden = false;
    refreshMenu();
    startupMessage = ''; notice.textContent = '';
    setPreparing(false);
}

function openGallery() { return openCollection('gallery'); }

async function openCollection(kind) {
    if (startButton.disabled) return;
    const request = ++collectionRequest;
    collectionPending = true;
    setPreparing(true);
    let settings;
    try {
        settings = (await loadSettings()).document;
        const issues = gameIssues(settings);
        if (issues.length) throw new Error(issues.join('\n'));
    } catch {
        if (applicationDisposed || request !== collectionRequest) return;
        collectionPending = false;
        startupMessage = `${kind}Failed`; notice.textContent = gameText(startupMessage);
        setPreparing(false); return;
    }
    if (applicationDisposed || request !== collectionRequest) return;
    collectionPending = false;
    title.hidden = true;
    const records = loadGalleryRecords(), definitions = Object.fromEntries(settings.cards.map(card => [card.id, card]));
    if (kind === 'records') recordsScreen = createRecordsScreen(root, records, definitions, showTitle);
    else galleryScreen = createGalleryScreen(root, records, definitions, showTitle);
}

async function start() {
    if (startButton.disabled) return;
    setPreparing(true);
    startupMessage = 'preparing'; notice.textContent = gameText(startupMessage);
    let settings, graphics;
    try {
        const [saved, resultGraphics] = await Promise.all([loadSettings(), activePresentation ? undefined : loadResultGraphics()]);
        settings = saved.document;
        graphics = resultGraphics;
        const issues = gameIssues(settings);
        if (issues.length) throw new Error(`設定が制作途中のため開始できません。\n${issues.join('\n')}`);
    } catch {
        if (applicationDisposed) return;
        startupMessage = 'startFailed'; notice.textContent = gameText(startupMessage);
        setPreparing(false);
        return;
    }
    if (applicationDisposed) return;
    title.hidden = true;
    gameLayout.hidden = false;
    settingsUI.attachTo(layoutScreen.areas.get('stock').fixedLayer);
    layoutScreen.render();
    const presentation = activePresentation ??= createLayoutPresentation(layoutScreen, graphics);
    resultScreen = createResultScreen(root, { onExit: showTitle,
        onReady: () => settingsUI.attachTo(null) });
    activeGame = mountGame(root, settings, presentation, result => {
        const { entry } = saveGalleryResult(result);
        result.representativePaintings = structuredClone(entry.paintings);
        void resultScreen.show(result);
    },
        { onEnding: () => resultScreen.begin() });
}
showTitle();
