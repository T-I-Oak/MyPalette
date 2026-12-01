const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { installDayStartGate, releaseDayStart } = require('../lib/dayStartGate.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const out = 'tmp_card_readability';
const settings = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8'));
for (const card of settings.cards) for (const step of card.steps) {
    step.playEffects = []; step.achievementEffects = [];
}
const fixture = `<!doctype html><meta charset="utf-8"><body class="theme-atelier texture-layout GameBrowserSurface">
<main class="LayoutScreen"><button id="panel-toggle" class="PanelToggle"></button></main>
<output id="version" style="position:fixed;right:0;top:0;z-index:99999;background:white"></output>
<script type="module">
import {initializeAppVersion} from './src/version.js';
document.querySelector('#version').textContent='v'+initializeAppVersion();
import {createLayoutScreen} from './src/ui/screenLayout/createLayoutScreen.js';
import {createLayoutPresentation} from './src/game/layoutPresentation.js';
import {mountGame} from './src/game/view.js';
import './src/ui/theme.css';import './src/ui/layout.css';import './src/ui/textures.css';
import './src/ui/states.css';import './src/ui/screenLayout/layout.css';
Math.random=()=>.4;
const root=document.querySelector('main'),screen=createLayoutScreen(root,document.querySelector('button'));
screen.setFixedScale(window.fixedScale);
const presentation=createLayoutPresentation(screen),mounted=mountGame(root,${JSON.stringify(settings)},presentation);
window.check={screen,presentation,mounted};window.probe={failures:[],flips:{},samples:0};
function observe(){
 const motion=document.querySelector('[data-card-scene-motion]')?.dataset.cardSceneMotion;
 for(const node of document.querySelectorAll('[data-scene-card]')){
  if(node.closest('.SceneShippedPainting'))continue;
  const faces=node.querySelector('.PaintingFaces'),front=node.querySelector('.PaintingFront'),back=node.querySelector('.PaintingBack');
  if(!faces)continue;
  const n=getComputedStyle(node),f=getComputedStyle(faces),a=getComputedStyle(front),b=getComputedStyle(back);
  if(node.classList.contains('state-flipping')){
   probe.flips[motion]=(probe.flips[motion]||0)+1;
   if(n.perspective==='none'||f.transformStyle!=='preserve-3d'||f.transform==='none'||a.backfaceVisibility!=='hidden'||b.backfaceVisibility!=='hidden'||a.visibility!=='visible'||b.visibility!=='visible')probe.failures.push('3D:'+motion);
  }else{
   const isBack=node.dataset.sceneBack==='true';
   if(n.perspective!=='none'||f.transform!=='none'||a.transform!=='none'||b.transform!=='none')probe.failures.push('flat:'+motion);
   if(a.visibility!==(isBack?'hidden':'visible')||b.visibility!==(isBack?'visible':'hidden'))probe.failures.push('face:'+motion);
  }
  for(const part of node.querySelectorAll('.PaintingFront,.PaintingSheet,.PaintingArtwork,.PaintingTab,.PaintingBlock')){
   if(getComputedStyle(part).borderLeftWidth!=='2px')probe.failures.push('border:'+part.className);
  }
 }
 probe.samples++;requestAnimationFrame(observe);
}
requestAnimationFrame(observe);
</script>`;

(async () => {
    fs.mkdirSync(out, { recursive: true });
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    const results = [];
    try {
        for (const reducedMotion of ['no-preference', 'reduce']) for (const viewport of [
            { width: 1200, height: 800 }, { width: 800, height: 1200 },
        ]) for (const fixedScale of [.65, 1, 1.2]) {
            const key = `${viewport.width}x${viewport.height}-${fixedScale}-${reducedMotion}`;
            if (process.env.MYPALETTE_CARD_CASE && process.env.MYPALETTE_CARD_CASE !== key) continue;
            const page = await browser.newPage({ viewport, reducedMotion });
            try {
                const errors = []; page.on('pageerror', error => errors.push(error.message));
                await page.addInitScript(scale => { window.fixedScale = scale; }, fixedScale);
                await page.route(base, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixture }));
                await installDayStartGate(page);
                await page.goto(base); await page.waitForFunction(() => window.check);
                const version = await page.locator('#version').textContent();
                assert.equal(version, 'v' + require('../../package.json').version);
                await page.evaluate(() => check.screen.openPanel());
                await page.waitForTimeout(400);
                await releaseDayStart(page);
                const idle = async () => {
                    await page.waitForFunction(() => check.mounted.session.game.state.phase === 'play' &&
                        !check.presentation.cards.busy && !document.querySelector('[data-card-scene-motion]'), null, { timeout: 60000 });
                    await page.waitForTimeout(60);
                    assert.equal(await page.locator('.PaintingCard.state-flipping').count(), 0);
                };
                await idle();
                const mode = await page.locator('.LayoutContent').getAttribute('data-layout');
                assert.equal(mode, viewport.width > viewport.height ? 'A' : 'B');
                await page.screenshot({ path: path.join(out, key + '-initial.png') });
                const hand = page.locator('.CardSceneCard[data-scene-area="hand"] .PaintingTitle').first();
                await hand.click({ force: true });
                const detail = page.locator('.GameCardDetail'); await detail.waitFor();
                await detail.getByRole('tab', { name: 'Step 1', exact: true }).click();
                assert.equal(await detail.locator('[aria-selected="true"]').textContent(), 'Step 1');
                assert.deepEqual(await detail.locator('.PaintingCard').evaluate(node => ({
                    perspective: getComputedStyle(node).perspective,
                    transform: getComputedStyle(node.querySelector('.PaintingFaces')).transform,
                })), { perspective: 'none', transform: 'none' });
                await page.screenshot({ path: path.join(out, key + '-detail.png') });
                await detail.getByRole('button', { name: '閉じる', exact: true }).click();
                await page.evaluate(() => {
                    const g = check.mounted.session.game;
                    g.step(g.state.hand[0]).playEffects = [{ type: 'exchangeCards', count: 1 }];
                });
                await page.locator('.HandFixedActions button:enabled').first().click({ force: true });
                await page.locator('[data-hand-return]:enabled').first().waitFor();
                await page.locator('[data-hand-return]:enabled').first().click({ force: true });
                await page.waitForFunction(() => document.querySelector('[data-stock-acquire]')?.disabled === false, null, { timeout: 60000 });
                await page.locator('[data-stock-acquire]:enabled').first().click({ force: true });
                await idle();
                await page.setViewportSize({ width: viewport.width + 16, height: viewport.height });
                await page.waitForTimeout(100); await page.setViewportSize(viewport); await idle();
                await page.screenshot({ path: path.join(out, key + '-final.png') });
                if (mode === 'B') {
                    await page.evaluate(() => check.screen.closePanel());
                    await page.waitForTimeout(450); await idle();
                    await page.screenshot({ path: path.join(out, key + '-board-closed.png') });
                }
                const probe = await page.evaluate(() => probe);
                assert.deepEqual(probe.failures, []);
                assert.deepEqual(errors, []);
                if (reducedMotion === 'no-preference') for (const motion of ['stock-reveal', 'draw', 'hand-return-flip']) {
                    assert.ok(probe.flips[motion] > 0, key + ': observed ' + motion);
                }
                const result = { key, mode, viewport, fixedScale, reducedMotion, version, browser: browser.version(), ...probe };
                results.push(result); fs.writeFileSync(path.join(out, process.env.MYPALETTE_CARD_CASE ? `results-${key}.json` : 'results.json'), JSON.stringify(results, null, 2));
                console.log('PASS ' + key + ' ' + JSON.stringify(probe.flips));
            } finally { await page.close(); }
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
