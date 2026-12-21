const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { version } = require('../../package.json');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_record_reset_alignment';
const sizes = [[1200,800], [375,667], [667,375], [375,553], [667,285], [390,844], [844,390]];
fs.mkdirSync(output, { recursive:true });
async function instrument(page) {
    await page.route(/\/src\/main\.js(?:\?.*)?$/, async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text())
            .replace('activeGame = mountGame(', 'window.testPresentation = presentation; activeGame = window.testGame = mountGame(')
            + '\nwindow.testStore = {loadGalleryRecords,saveGalleryResult};' });
    });
}
async function open(page) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    if (!await page.locator('.SettingsButton').isVisible()) await page.locator('#panel-toggle').click();
    await page.locator('.SettingsButton').click();
}
const read = page => page.evaluate(() => JSON.parse(localStorage.getItem('MyPalette')));
async function seed(page) {
    await page.evaluate(async () => {
        window.testStore.saveGalleryResult({ maxCredit:3,fame:5,day:2,shipped:[],journal:{requests:[{card:{id:'A01',step:0}}],progress:[],declines:[],credit:null} });
        const {saveDiceListPreferences} = await import('./src/game/diceListPreferences.js');
        saveDiceListPreferences({x:17,y:23},null);
    });
    await page.reload();
}
async function reset(page) {
    await open(page); await page.locator('.SettingsReset').click(); await page.locator('.SettingsResetAccept').click();
}
async function ready(page) {
    await page.waitForFunction(() => window.testGame?.session.game.state.phase === 'play' &&
        !testGame.session.game.state.rollRequest && !testPresentation.cards.busy && !testPresentation.cards.model.motion,
    null, {timeout:90000});
}
async function placements(page) {
    return page.evaluate(() => {
        const cards = testPresentation.cards;
        return [...cards.model.cards].map(([id, record]) => {
            const area = record.area, pose = cards.poseFor(id);
            return {id,area,placement:cards.placement(id,area),matrix:[...pose.matrix],actual:[...record.pose.matrix]};
        });
    });
}
(async () => {
    const browser = await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge'});
    const report = {version,browser:browser.version(),layouts:[],flow:[]};
    try {
        for (const reducedMotion of ['reduce','no-preference']) {
            const context = await browser.newContext({reducedMotion,hasTouch:true});
            const page = await context.newPage(), errors = [];
            page.on('pageerror', e => { errors.push(e.stack); console.error(e.stack); }); await instrument(page); await page.goto(base);
            await seed(page);
            for (const language of ['ja','en']) {
                await open(page); await page.locator(`[data-language="${language}"]`).click();
                for (const [width,height] of sizes) {
                    await page.setViewportSize({width,height});
                    for (const confirm of [false,true]) {
                        if (confirm) await page.locator('.SettingsReset').click();
                        const box = await page.locator('.SettingsDialog').evaluate(node => {
                            const r = node.getBoundingClientRect();
                            return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,overflow:node.scrollWidth>node.clientWidth+1};
                        });
                        assert.ok(box.x>=0 && box.y>=0 && box.right<=width+1 && box.bottom<=height+1 && !box.overflow, JSON.stringify(box));
                        const last = page.locator(confirm?'.SettingsResetAccept':'.SettingsReset');
                        await last.scrollIntoViewIfNeeded();
                        assert.ok(await last.isVisible());
                        if (confirm) {
                            assert.equal(await page.locator('.SettingsFooter').isVisible(),false);
                            assert.equal(await page.locator('.SettingsResetActions button').count(),2);
                        } else {
                            assert.equal(await page.locator('.SettingsChoices legend').count(),2);
                            assert.equal(await page.locator('.SettingsAlignment button').count(),2);
                            const appearance=await page.evaluate(()=>{
                                const reset=document.querySelector('.SettingsReset'),close=document.querySelector('.SettingsClose');
                                return {gap:close.getBoundingClientRect().top-reset.getBoundingClientRect().bottom,
                                    danger:getComputedStyle(reset).backgroundColor!==getComputedStyle(close).backgroundColor};
                            });
                            assert.ok(appearance.gap>=24 && appearance.danger,JSON.stringify(appearance));
                        }
                        await page.screenshot({path:`${output}/${language}-${reducedMotion}-${width}-${height}-${confirm?'confirm':'settings'}.png`});
                        if (confirm) await page.locator('.SettingsResetCancel').tap();
                        report.layouts.push({language,reducedMotion,width,height,confirm});
                    }
                }
                await page.locator('.SettingsClose').click();
            }
            await page.setViewportSize({width:1200,height:800});
            const before = await read(page);
            await open(page); await page.locator('.SettingsReset').click(); await page.keyboard.press('Escape');
            assert.equal(await page.locator('.SettingsResetConfirmation').isVisible(),true);
            assert.deepEqual(await read(page),before);
            await page.locator('.SettingsResetCancel').click();
            assert.equal(await page.locator('.SettingsResetConfirmation').isVisible(),false);
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('.SettingsDialog').isVisible(),true);
            await page.locator('.SettingsClose').click();
            await open(page);
            await page.evaluate(() => { window.originalSetItem=Storage.prototype.setItem; Storage.prototype.setItem=function(key,value){if(key==='MyPalette') throw new DOMException('quota','QuotaExceededError'); return originalSetItem.call(this,key,value);}; });
            await page.locator('.SettingsReset').click(); await page.locator('.SettingsResetAccept').click();
            assert.equal(await page.locator('.SettingsResetConfirmation').isVisible(), false);
            assert.equal(await page.evaluate(() => testStore.loadGalleryRecords().totalGames), 0);
            await page.locator('[data-alignment="true"]').click();
            assert.equal(await page.locator('[data-alignment="true"]').getAttribute('aria-pressed'), 'true');
            assert.deepEqual(await read(page),before);
            const notice = page.locator('gameworks-save-recovery');
            const retry = notice.locator('button');
            await retry.waitFor();
            await page.evaluate(() => { Storage.prototype.setItem=window.originalSetItem; });
            await retry.click();
            await notice.waitFor({state:'detached'});
            assert.equal((await read(page)).creditRecords.d.totalGames,0);
            assert.deepEqual((await read(page))['ui.diceList'],before['ui.diceList']);
            await page.locator('.SettingsClose').click();
            await page.reload(); assert.equal((await read(page))['ui.cardAlignment'].d,true);
            assert.equal(await page.getByRole('button',{name:'Records',exact:true}).count(),0);
            // Reset from each collection must dispose its stale view and lock both menu entries.
            for (const [label,screen] of [['Records','.RecordsScreen'],['Gallery','.GalleryScreen']]) {
                await seed(page); await page.getByRole('button',{name:label,exact:true}).click(); await page.waitForSelector(screen);
                await reset(page); assert.equal(await page.locator(screen).count(),0);
                await page.locator('.SettingsClose').click();
                assert.equal(await page.getByRole('button',{name:'Records',exact:true}).count(),0);
                assert.equal(await page.getByRole('button',{name:'Gallery',exact:true}).count(),0);
            }
            await page.getByRole('button',{name:'Start game',exact:true}).click(); await ready(page);
            const aligned = await placements(page);
            for (const card of aligned) if (['hand','stock','deck','discard'].includes(card.area)) {
                assert.equal(card.placement.angle,0); assert.ok(Math.abs(card.matrix[1])<1e-8);
            }
            await open(page); await page.locator('[data-alignment="false"]').tap();
            const scattered = await placements(page);
            aligned.forEach((card,i) => { assert.equal(card.placement.x,scattered[i].placement.x); assert.equal(card.placement.y,scattered[i].placement.y); });
            await page.locator('.SettingsClose').click();
            // Exercise a real scene flight in both panel layouts; preserve node identities and references.
            for (const [width,height] of [[1200,800],[390,844]]) {
                await page.setViewportSize({width,height});
                await page.evaluate(async () => {
                    const cards=testPresentation.cards, before=[...document.querySelectorAll('.CardSceneCard')];
                    const state=structuredClone(cards.display); state.discard.push(state.deck.pop());
                    const promise=cards.move(state,600,'alignment-check');
                    await new Promise(resolve=>requestAnimationFrame(resolve));
                    const {saveCardAlignment}=await import('./src/game/cardAlignmentPreferences.js');
                    saveCardAlignment(true); await promise;
                    if(before.some(node=>!node.isConnected)||new Set(document.querySelectorAll('.CardSceneCard')).size!==45) throw Error('card identity lost');
                    for(const [id,record] of cards.model.cards) if(['hand','stock','deck','discard'].includes(record.area)) {
                        const expected=cards.poseFor(id).matrix;
                        if(record.pose.matrix.some((v,i)=>Math.abs(v-expected[i])>.00001)) throw Error('arrival mismatch '+id);
                    }
                    await cards.move(testGame.session.game.state,0,'restore'); cards.update();
                    saveCardAlignment(false);
                });
            }
            // Real game end after resetting saved history: current game survives, saves exactly once.
            await page.setViewportSize({width:1200,height:800});
            const snapshot=await page.evaluate(()=>JSON.stringify(testGame.session.game.state));
            await reset(page); assert.equal(await page.evaluate(()=>JSON.stringify(testGame.session.game.state)),snapshot);
            await page.locator('.SettingsClose').click();
            await page.evaluate(()=>{const s=testGame.session.game.state;s.credit=1;for(const d of s.dice){d.used=false;d.faces[d.current]={color:'red',material:'brush'};}});
            await page.locator('[data-game-end-day]').click();
            const confirm=page.getByRole('button',{name:'Finish work',exact:true}); if(await confirm.count()) await confirm.click();
            await page.waitForFunction(()=>document.querySelector('.ResultJournal')?.inert===false,null,{timeout:30000});
            assert.equal((await read(page)).creditRecords.d.totalGames,1);
            await reset(page); assert.equal(await page.locator('.ResultJournal').count(),1);
            assert.equal((await read(page)).creditRecords.d.totalGames,0);
            await page.locator('.SettingsClose').click(); await page.getByRole('button',{name:'Finish',exact:true}).click();
            assert.equal(await page.getByRole('button',{name:'Records',exact:true}).count(),0);
            await page.getByRole('button',{name:'Start game',exact:true}).click(); await ready(page);
            assert.equal((await read(page))['ui.cardAlignment'].d,false);
            assert.deepEqual(errors,[]); report.flow.push({reducedMotion,passed:true});
            await context.close();
        }
    } finally { fs.writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2)); await browser.close(); }
    console.log(JSON.stringify({version,layouts:report.layouts.length,flow:report.flow}));
})().catch(error=>{console.error(error);process.exitCode=1;});
