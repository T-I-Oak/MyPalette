const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { version } = require('../../package.json');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_settings_i18n';
fs.mkdirSync(output, { recursive: true });
const sizes = [{ width:1200,height:800 }, { width:800,height:1200 }, { width:390,height:844 }, { width:844,height:390 }];
const nextFrame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function instrument(page) {
    await page.route(/\/src\/main\.js(?:\?.*)?$/, async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('activeGame = mountGame(',
            'window.settingsPresentation = presentation; activeGame = window.settingsGame = mountGame(');
        await route.fulfill({ response, body: body + `
window.settingsLayout = layoutScreen;
window.finishSettingsGame = async () => {
    const game = activeGame.session.game, state = game.state;
    const {emptyRecords,recordResultDetails}=await import('./game/personalRecords.js');
    const result={day: state.day, fame: state.fame, shipped: state.shipped, journal: game.journal.snapshot(), definitions: game.definitions};
    result.representativePaintings=recordResultDetails(emptyRecords(),result).entry.paintings;
    return resultScreen.show(result);
};` });
    });
    await page.route(/\/src\/game\/view\.js(?:\?.*)?$/, async route => {
        const response = await route.fetch();
        const source = await response.text(); assert(source.includes('return { session, dispose };'));
        await route.fulfill({ response, body: source.replace('return { session, dispose };', 'return { session, dispose, refresh: render };') });
    });
}
async function language(page, code) {
    const reopened = await page.locator('.SettingsButton').isHidden();
    if (reopened) await page.locator('#panel-toggle').click();
    await page.locator('.SettingsButton').click();
    await page.locator(`[data-language="${code}"]`).click();
    assert.equal(await page.locator('html').getAttribute('lang'), code);
    await page.locator('.SettingsClose').click();
    if (reopened) { await page.locator('#panel-toggle').click(); await page.locator('.SettingsButton').waitFor({state:'hidden'}); }
}
async function ready(page) {
    await page.waitForFunction(() => window.settingsGame?.session.game.state.phase === 'play' &&
        !settingsGame.session.game.state.rollRequest && !settingsPresentation.cards.busy &&
        document.querySelector('.HandFixedActions button:enabled'), null, { timeout:90000 });
}
function rectangles(page) {
    return page.evaluate(() => {
        const box = node => { const {x,y,width,height} = node.getBoundingClientRect(); return {x,y,width,height}; };
        const gear = box(document.querySelector('.SettingsButton'));
        const paintings = [...document.querySelectorAll('.SceneShippedCanvas')].map(node => {
            const art = box(node), width = Math.max(0, Math.min(gear.x+gear.width, art.x+art.width)-Math.max(gear.x,art.x));
            const height = Math.max(0, Math.min(gear.y+gear.height, art.y+art.height)-Math.max(gear.y,art.y));
            return { art, overlap:{width,height,area:width*height} };
        });
        return {gear,paintings};
    });
}
(async () => {
    const browser = await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge'});
    const report = {version, browser:browser.version(), cases:[], overlap:[]};
    try {
        for (const saved of [null,'ja','en','zh']) {
            const context = await browser.newContext();
            const page = await context.newPage();
            await page.addInitScript(value => { if (value && !sessionStorage.getItem('settings-test-initialized')) { localStorage.setItem('gameworks_portal_lang', value); sessionStorage.setItem('settings-test-initialized','1'); } }, saved);
            await page.goto(base);
            const active = saved === null ? 'ja' : saved === 'zh' ? 'en' : saved;
            assert.equal(await page.locator('html').getAttribute('lang'), active);
            assert.equal(await page.evaluate(() => localStorage.getItem('gameworks_portal_lang')), saved);
            await page.locator('.SettingsButton').click();
            assert.equal(await page.locator(`.SettingsLanguage[data-language="${active}"]`).getAttribute('aria-pressed'), 'true');
            await page.locator('[data-language="en"]').click();
            await page.locator('.SettingsClose').click();
            await page.reload(); assert.equal(await page.locator('html').getAttribute('lang'),'en');
            const other = await context.newPage(); await other.goto(base); await language(other,'ja');
            await page.waitForFunction(() => document.documentElement.lang === 'ja');
            report.cases.push(`initial=${saved}: restore, unsupported fallback, reload and cross-tab sync`);
            await context.close();
        }
        console.log('PASS initial languages, reload and cross-tab synchronization');
        for (const reducedMotion of (process.env.MYPALETTE_SETTINGS_MOTION ? [process.env.MYPALETTE_SETTINGS_MOTION] : ['reduce','no-preference'])) {
            const context = await browser.newContext({viewport:sizes[0],reducedMotion});
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message)); await instrument(page); await page.goto(base);
            assert.match(await page.locator('.TitleMetadata').textContent(), new RegExp(`v${version.replaceAll('.','\\.')}$`));
            assert.equal(await page.locator('.SettingsButton').innerText(),'');
            for (const viewport of sizes) for (const code of ['ja','en']) {
                await page.setViewportSize(viewport); await language(page,code);
                await page.locator('.SettingsButton').click();
                const box = await page.locator('.SettingsDialog').boundingBox();
                assert(box.x>=0 && box.y>=0 && box.x+box.width<=viewport.width+1 && box.y+box.height<=viewport.height+1);
                await page.screenshot({path:`${output}/title-${reducedMotion}-${code}-${viewport.width}x${viewport.height}.png`});
                await page.locator('.SettingsClose').click();
            }
            await page.setViewportSize(sizes[0]); await page.locator('.SettingsButton').hover();
            await page.waitForTimeout(220);
            const hovered = await page.locator('.SettingsButton svg').evaluate(node => getComputedStyle(node).transform);
            assert.equal(hovered === 'none', reducedMotion === 'reduce');
            await page.mouse.move(600,400); await page.waitForTimeout(220);
            assert.equal(await page.locator('.SettingsButton svg').evaluate(node => getComputedStyle(node).transform),'none');
            await page.locator('.TitleMenuButton').click();
            // Change language while the first day's presentation/physical roll is still pending.
            await language(page,'ja'); await ready(page);
            for (const viewport of sizes) {
                await page.setViewportSize(viewport); await nextFrame(page);
                if (await page.locator('.SettingsButton').isHidden()) await page.locator('#panel-toggle').click();
                await page.locator('.SettingsButton').waitFor({state:'visible'}); await page.waitForTimeout(300);
                const placement = await page.locator('.SettingsButton').evaluate(button => {
                    const box = node => {const {x,y,width,height}=node.getBoundingClientRect();return{x,y,width,height};};
                    const frame=settingsLayout.areas.get('stock').layoutFrame, gear=box(button);
                    const band={x:frame.rect.x,y:frame.rect.y,width:frame.rect.width,height:frame.drawRect.y-frame.rect.y};
                    const labels=[...document.querySelectorAll('.StockArea h3')].map(box);
                    return {gear,band,scale:frame.fixedScale,labels,parent:button.parentElement.matches('.LayoutAreaFixed[data-area="stock"]')};
                });
                assert.equal(placement.parent,true);
                assert(Math.abs(placement.gear.width-32*placement.scale)<1);
                assert(placement.gear.y>=placement.band.y-.1 && placement.gear.y+placement.gear.height<=placement.band.y+placement.band.height+.1);
                assert(placement.gear.x>=placement.band.x && placement.gear.x+placement.gear.width<=placement.band.x+placement.band.width+.1);
                for(const label of placement.labels) assert(placement.gear.x+placement.gear.width<=label.x || label.x+label.width<=placement.gear.x || placement.gear.y+placement.gear.height<=label.y || label.y+label.height<=placement.gear.y);
                await page.screenshot({path:`${output}/fixed-settings-${reducedMotion}-${viewport.width}x${viewport.height}.png`});
                report.cases.push({viewport,reducedMotion,placement});
                if(viewport.width<viewport.height) {await page.locator('#panel-toggle').click(); await page.locator('.SettingsButton').waitFor({state:'hidden'});}
            }
            await page.setViewportSize(sizes[0]); await nextFrame(page);

            await page.locator('.DiceListOpen').click();
            const id = await page.evaluate(() => settingsGame.session.game.state.dice[0].id);
            await page.locator(`.DiceListRow[data-die-id="${id}"] .DiceListVisual`).click();
            await page.evaluate(() => { window.keptList = document.querySelector('.DiceList'); window.keptRow = document.querySelector('.DiceListRow'); });
            const before = await page.evaluate(() => JSON.stringify(settingsGame.session.game.state));
            await language(page,'en');
            assert.equal(await page.evaluate(() => keptList === document.querySelector('.DiceList') && keptRow === document.querySelector('.DiceListRow')),true);
            assert.equal(await page.locator(`.DiceListRow[data-die-id="${id}"] .DiceListVisual`).getAttribute('aria-pressed'),'true');
            assert.equal(await page.evaluate(() => JSON.stringify(settingsGame.session.game.state)), before);
            await page.locator('.DiceListClose').click();
            const source = page.locator('.CardSceneCard[data-scene-area="hand"] .PaintingArtwork').first();
            await source.click(); const detail = page.locator('.GameCardDetail');
            await detail.getByRole('tab',{name:'Step 2',exact:true}).click();
            await page.evaluate(() => { window.keptDetail = document.querySelector('.GameCardDetail'); window.keptTab = keptDetail.querySelector('[aria-selected="true"]'); });
            const languageTab = await context.newPage(); await languageTab.goto(base); await language(languageTab,'ja');
            await page.waitForFunction(() => document.documentElement.lang === 'ja'); await languageTab.close();
            assert.equal(await page.evaluate(() => keptDetail === document.querySelector('.GameCardDetail') && keptTab.getAttribute('aria-selected') === 'true'),true);
            await detail.getByRole('button',{name:'閉じる',exact:true}).click();
            await page.evaluate(() => {
                const game = settingsGame.session.game, first = game.state.hand[0];
                game.definitions[first.id].steps[first.step].playEffects = [{type:'changeColor',color:'red',count:1}];
            });
            await page.locator('.HandFixedActions button').first().click();
            await page.waitForFunction(() => document.querySelector('.PaletteEffectConfirm') && !settingsPresentation.cards.busy);
            await page.locator('.DiceListOpen').click();
            await page.locator(`.DiceListRow[data-die-id="${id}"] .DiceListVisual`).click();
            const pending = await page.evaluate(() => JSON.stringify(settingsGame.session.game.state));
            for (const viewport of sizes) {
                await page.setViewportSize(viewport); await nextFrame(page); await language(page,'en');
                assert.equal(await page.evaluate(() => JSON.stringify(settingsGame.session.game.state)),pending);
                await page.screenshot({path:`${output}/effect-${reducedMotion}-${viewport.width}x${viewport.height}.png`});
                await language(page,'ja');
            }
            await page.locator('.DiceListClose').click();
            assert.equal(await page.locator('.PaletteEffectConfirm').isEnabled(),true);
            await page.locator('.PaletteEffectConfirm').evaluate(button => button.click());
            await page.waitForFunction(() => !settingsGame.session.game.state.pending);
            assert.equal(await page.evaluate(id => {const die=settingsGame.session.game.state.dice.find(d=>d.id===id); return die.faces[die.current].color;},id),'red');
            // Geometry fixtures use real scene rendering, without claiming these are played completions.
            for (const count of [1,3,10,45]) {
                await page.evaluate(count => {
                    const state=settingsGame.session.game.state;
                    const all=[...state.hand,...state.field,...state.deck,...state.discard,...state.shipped,...Object.values(state.stocks).flat()];
                    state.hand=[];state.field=[];state.deck=[];state.discard=[];state.shipped=all.slice(0,count).map(card=>({...card,step:3}));
                    state.stocks={A:[],B:[],C:[]};state.public={A:null,B:null,C:null};
                    state.deck=all.slice(count); settingsPresentation.cards.adopt(state); settingsGame.refresh();
                },count);
                for (const viewport of sizes.filter(size=>size.width<size.height)) {
                    await page.setViewportSize(viewport); await nextFrame(page);
                    if (await page.locator('.SettingsButton').isHidden()) await page.locator('#panel-toggle').click();
                    await page.locator('.SettingsButton').waitFor({state:'visible'}); await page.waitForTimeout(300);
                    const measured = await rectangles(page);
                    assert(measured.paintings.every(painting => painting.overlap.area === 0));
                    assert.equal(measured.paintings.length,count);
                    report.overlap.push({reducedMotion,count,viewport,...measured});
                    await page.screenshot({path:`${output}/shipped-${count}-${reducedMotion}-${viewport.width}x${viewport.height}.png`});
                }
            }
            await page.evaluate(() => finishSettingsGame());
            assert.equal(await page.locator('.ResultJournal').isVisible(),true);
            await language(page,'en'); assert.equal(await page.locator('.ResultJournal').getAttribute('aria-label'),'Work journal');
            await language(page,'ja'); assert.equal(await page.locator('.ResultJournal').getAttribute('aria-label'),'作業日誌');
            await page.locator('.JournalActions button').nth(1).click();
            assert.equal(await page.locator('.TitleScreen').isVisible(),true);
            assert.equal(await page.locator('.SettingsButton').count(),1);
            await page.locator('.TitleMenuButton').click(); await ready(page);
            assert.equal(await page.locator('.SettingsButton').count(),1);
            assert.deepEqual(errors,[]);
            report.cases.push(`${reducedMotion}: title dimensions, gear motion, live roll, dice selection, detail tab, effect continuation, shipped geometry, finish and restart`);
            console.log(`PASS ${reducedMotion}: settings, state preservation, dimensions, finish and restart`);
            await context.close();
        }
        for (const viewport of [sizes[0], sizes[2]]) {
            const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
            try {
                const page = await context.newPage(), errors = [];
                page.on('pageerror', error => errors.push(error.message));
                page.on('console', message => {
                    if (message.type() === 'error' && message.text().startsWith('i18n: listener error:')) errors.push(message.text());
                });
                await instrument(page); await page.goto(base);
                const start = page.locator('.TitleMenuButton').first();
                assert.equal(await start.innerText(), 'ゲーム開始');
                await start.click(); await ready(page);
                await page.evaluate(() => finishSettingsGame());
                await page.locator('.ResultJournal').getByRole('button', { name: '終了', exact: true }).click();
                await start.waitFor();
                const menu = page.locator('.TitleMenu');
                const japanese = await menu.locator('.TitlePlaque').allTextContents();
                await page.evaluate(() => { window.settingsTitleDocument = document; });
                await language(page, 'en');
                const translated = { 'ゲーム開始': 'Start game', '記録': 'Records', 'ギャラリー': 'Gallery' };
                assert.deepEqual(await menu.locator('.TitlePlaque').allTextContents(), japanese.map(label => translated[label]));
                await language(page, 'ja');
                assert.deepEqual(await menu.locator('.TitlePlaque').allTextContents(), japanese);
                assert.equal(await page.evaluate(() => window.settingsTitleDocument === document), true);
                await language(page, 'en');
                await start.click(); await ready(page);
                const fame = page.locator('.InfoDay [role="img"]');
                const count = await page.evaluate(() => settingsGame.session.game.state.fame);
                assert.equal(await fame.getAttribute('aria-label'), `Fame: ${count}`);
                await language(page, 'ja');
                assert.equal(await fame.getAttribute('aria-label'), `名声 ${count}`);
                assert.deepEqual(errors, []);
                report.cases.push(`MP87-01 ${viewport.width}x${viewport.height}: journal exit, title languages, no reload, restart fame`);
            } finally { await context.close(); }
        }
        const touchContext = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
        const touch = await touchContext.newPage(); await instrument(touch); await touch.goto(base);
        await touch.locator('.TitleMenuButton').tap(); await ready(touch);
        assert.equal(await touch.locator('.SettingsButton').isHidden(),true);
        await touch.locator('#panel-toggle').tap(); await touch.locator('.SettingsButton').tap();
        await touch.locator('[data-language="en"]').tap(); await touch.locator('.SettingsClose').tap();
        assert.equal(await touch.locator('html').getAttribute('lang'),'en');
        await touch.locator('#panel-toggle').tap(); assert.equal(await touch.locator('.SettingsButton').isHidden(),true);
        assert.equal(await touch.locator('.HandFixedActions button:enabled').count(),4);
        await touch.screenshot({path:`${output}/touch-b-panel-closed.png`}); await touchContext.close();
        report.cases.push('Chromium touch: B panel, settings selection and continued play');
        fs.writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
