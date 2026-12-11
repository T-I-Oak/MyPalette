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
import './ui/theme.css';
import './ui/layout.css';
import './ui/textures.css';
import './ui/states.css';
import './ui/screenLayout/layout.css';

const version = initializeAppVersion();
let applicationDisposed = false;
const settingsUI = createSettings(document.body);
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
const menuActions = { start, gallery: openGallery };
let menuItems = [], startButton, galleryScreen;
function refreshMenu() {
    const records = loadGalleryRecords();
    menuItems = setMenuItems(titleMenuEntries.filter(entry => entry.unlocked || entry.id === 'gallery' && records.unlocked)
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
    galleryScreen?.dispose(); galleryScreen = null;
    settingsUI.attachTo(null);
    resultScreen?.dispose(); resultScreen = null;
    activeGame?.dispose(); activeGame = null;
    activePresentation?.dispose(); activePresentation = null;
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

async function openGallery() {
    if (startButton.disabled) return;
    setPreparing(true);
    let settings;
    try {
        settings = (await loadSettings()).document;
        const issues = gameIssues(settings);
        if (issues.length) throw new Error(issues.join('\n'));
    } catch {
        if (applicationDisposed) return;
        startupMessage = 'galleryFailed'; notice.textContent = gameText(startupMessage);
        setPreparing(false); return;
    }
    if (applicationDisposed) return;
    title.hidden = true;
    galleryScreen = createGalleryScreen(root, loadGalleryRecords(), Object.fromEntries(settings.cards.map(card => [card.id, card])), showTitle);
}

async function start() {
    if (startButton.disabled) return;
    setPreparing(true);
    startupMessage = 'preparing'; notice.textContent = gameText(startupMessage);
    let settings, graphics;
    try {
        const [saved, resultGraphics] = await Promise.all([loadSettings(), loadResultGraphics()]);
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
    const presentation = createLayoutPresentation(layoutScreen, graphics);
    activePresentation = presentation;
    resultScreen = createResultScreen(root, { onExit: showTitle,
        onReady: () => settingsUI.attachTo(null) });
    activeGame = mountGame(root, settings, presentation, result => {
        saveGalleryResult(result);
        void resultScreen.show(result);
    },
        { onEnding: () => resultScreen.begin() });
}
showTitle();
