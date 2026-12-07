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
import './ui/theme.css';
import './ui/layout.css';
import './ui/textures.css';
import './ui/states.css';
import './ui/screenLayout/layout.css';

const version = initializeAppVersion();
const settingsUI = createSettings(document.body);
const unsubscribeLanguage = onLanguageChange(() => {
    document.documentElement.lang = getActiveLanguage();
    refreshLocalized(document.body);
});
document.documentElement.lang = getActiveLanguage();
const disposeBrowserZoom = preventBrowserZoom(document.body);
const disposeBrowserContextMenu = preventBrowserContextMenu(document.body);
if (import.meta.hot) import.meta.hot.dispose(() => {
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
const menuActions = { start };
const menuItems = setMenuItems(titleMenuEntries.filter(entry => entry.unlocked)
    .map(entry => ({ ...entry, onSelect: menuActions[entry.id] })));
const [{ button: startButton }] = menuItems;
bindText(notice, () => startupMessage ? gameText(startupMessage) : '');

function setPreparing(preparing) {
    for (const { button } of menuItems) button.disabled = preparing;
    startButton.classList.toggle('state-preparing', preparing);
}

const result = document.createElement('section');
result.className = 'GameStartup';
const resultHeading = document.createElement('h1');
bindText(resultHeading, () => gameText('finished'));
const returnButton = document.createElement('button');
returnButton.type = 'button';
returnButton.tabIndex = -1;
returnButton.className = 'Button texture-raised';
bindText(returnButton, () => gameText('returnTitle'));
result.append(resultHeading, returnButton);
root.append(title, result);

function showTitle() {
    settingsUI.attachTo(null);
    gameLayout.hidden = true;
    result.hidden = true;
    title.hidden = false;
    startupMessage = ''; notice.textContent = '';
    setPreparing(false);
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
        startupMessage = 'startFailed'; notice.textContent = gameText(startupMessage);
        setPreparing(false);
        return;
    }
    title.hidden = true;
    gameLayout.hidden = false;
    settingsUI.attachTo(layoutScreen.areas.get('stock').fixedLayer);
    layoutScreen.render();
    const presentation = createLayoutPresentation(layoutScreen, graphics);
    mountGame(root, settings, presentation, () => {
        presentation.dispose();
        settingsUI.attachTo(null);
        gameLayout.hidden = true;
        result.hidden = false;
    });
}
returnButton.addEventListener('click', showTitle);
showTitle();
