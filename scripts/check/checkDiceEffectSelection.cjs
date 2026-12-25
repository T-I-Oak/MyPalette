const {chromium} = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {version} = require('../../package.json');
const {diceEffectSelectionFixture} = require('../lib/diceEffectSelectionFixture.cjs');
const {dicePointerTarget} = require('../lib/dicePointerTarget.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const output = 'tmp_dice_effect_selection';
fs.mkdirSync(output,{recursive:true});
(async () => {
    const browser = await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge',headless:true});
    try {
        for (const reducedMotion of (process.env.MYPALETTE_EFFECT_MOTION ? [process.env.MYPALETTE_EFFECT_MOTION] : ['reduce','no-preference'])) {
            const page = await browser.newPage({viewport:{width:1200,height:900},reducedMotion});
            const errors=[];page.on('pageerror',e=>errors.push(e.message));
            await page.route(base,route=>route.fulfill({contentType:'text/html',body:diceEffectSelectionFixture()}));
            async function prepare(type,mode='normal',timing='play') {
                await page.goto(base);
                await page.waitForFunction(()=>window.reviewScene && review.session.game.state.phase==='play' &&
                    !review.session.game.task && document.querySelector('.HandFixedActions button:enabled'),null,{timeout:90000});
                assert.equal(await page.locator('#version').textContent(),`v${version}`);
                assert.equal(await page.getByRole('button',{name:'すべてリロール（リロール権1個消費）',exact:true}).count(),1);
                assert.equal(await page.getByRole('button',{name:'1個リロール（リロール権1個消費）',exact:true}).count(),1);
                await page.selectOption('#effect',type);await page.selectOption('#case',mode);await page.selectOption('#timing',timing);
                await page.click('#prepare');await page.locator('.HandFixedActions button').first().click();
                await page.waitForFunction(()=>!reviewPresentation.cards.busy);
                if(timing==='reward') {
                    await paletteTap('D1');
                    await page.getByRole('button',{name:'選択ダイスで達成',exact:true}).click();
                }
                await page.waitForFunction(()=>!reviewPresentation.cards.busy);
            }
            async function paletteTap(id) {
                const point=await dicePointerTarget(page,'reviewScene',null,id);assert(point,`visible icon ${id}`);
                await page.mouse.click(point.x,point.y);
            }
            async function listTap(id) {
                await page.locator(`.DiceListRow[data-die-id="${id}"] .DiceListVisual`).click();
            }
            const confirm=page.locator('.PaletteEffectConfirm');
            for(const type of ['changeColor','changeMaterial','changeSpecialFace','useDie','reroll']) {
                await prepare(type);
                assert.equal(await page.locator('.GameChoice').count(),0);
                assert.equal(await confirm.getAttribute('title'),null);
                assert.equal(await confirm.evaluate(node=>{
                    const event=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});node.dispatchEvent(event);return event.defaultPrevented;
                }),true);
                assert(await confirm.isDisabled());
                const labels={changeColor:'1個選択して面を赤に変更する',changeMaterial:'1個選択して面を絵筆に変更する',
                    changeSpecialFace:'1個選択して面を名声値＋1に変更する',useDie:'2個選択して使用済みにする',reroll:'1個以上選択してリロールする'};
                assert.equal(await confirm.getAttribute('aria-label'),labels[type]);
                assert.equal(await confirm.locator('canvas').count(),type.startsWith('change')?1:0);
                await page.click('.DiceListOpen');await listTap('D2');
                assert(await page.evaluate(()=>reviewScene.selected.has('D2')));
                await page.click('.DiceListClose');await paletteTap('D2');
                await page.click('.DiceListOpen');
                assert.equal(await page.locator('[data-die-id="D2"].DiceListRow').getAttribute('class').then(c=>c.includes('state-selected')),false);
                await page.click('.DiceListClose');await paletteTap('D2');
                await page.click('.DiceListOpen');
                assert(await page.locator('[data-die-id="D2"].DiceListRow').evaluate(n=>n.classList.contains('state-selected')));
                const n=type==='useDie'?2:1;
                if(n===2) {assert(await confirm.isDisabled());await listTap('D1');}
                assert(await confirm.isEnabled());
                await listTap('D3');assert.equal(await confirm.isEnabled(),type==='reroll');
                await listTap('D3');
                for(const viewport of [{width:800,height:1200},{width:390,height:844},{width:844,height:390},{width:1200,height:900}]) {
                    await page.setViewportSize(viewport);
                    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                    assert(await confirm.isEnabled());
                    const box=await confirm.boundingBox();assert(box.width>0 && box.x>=0 && box.x+box.width<=viewport.width+1);
                    await page.screenshot({path:`${output}/${type}-${reducedMotion}-${viewport.width}-${viewport.height}.png`});
                }
                const tickets=await page.evaluate(()=>review.session.game.state.rerolls);
                assert(await confirm.isEnabled());await confirm.evaluate(button=>button.click());
                await page.waitForFunction(()=>!review.session.game.task,null,{timeout:90000});
                const result=await page.evaluate(()=>({dice:review.session.game.state.dice,before:effectBefore,
                    faces:reviewScene.group.dice.map(d=>d.faces),tickets:review.session.game.state.rerolls}));
                assert.equal(result.tickets,tickets);
                for(let i=0;i<3;i++) {
                    const die=result.dice[i],chosen=i===1 || type==='useDie'&&i===0;
                    if(!chosen)assert.deepEqual(die,result.before[i]);
                    else if(type==='useDie')assert.equal(die.used,true);
                    else if(type==='changeColor')assert.equal(die.faces[die.current].color,'red');
                    else if(type==='changeMaterial')assert.equal(die.faces[die.current].material,'brush');
                    else if(type==='changeSpecialFace')assert.deepEqual(die.faces[die.current],{special:'fame1'});
                    assert.deepEqual(result.faces[i],die.faces);
                }
                console.log(`PASS ${type} ${reducedMotion}: both selection paths, count, A/B dimensions, result`);
            }
            for(const type of ['changeColor','changeMaterial','changeSpecialFace','useDie','reroll']) {
                for(const mode of ['chain','short','empty']) {
                    await prepare(type,mode);
                    let count=0;
                    while(await page.evaluate(()=>Boolean(review.session.game.state.pending))) {
                        assert(await confirm.isDisabled());
                        const ids=await page.evaluate(()=>review.session.game.state.pending.options.slice(0,review.session.game.state.pending.min).map(o=>o.id));
                        await page.click('.DiceListOpen');for(const id of ids)await listTap(id);
                        await page.click('.DiceListClose');assert(await confirm.isEnabled());await confirm.evaluate(button=>button.click());count++;
                        await page.waitForFunction(()=>!review.session.game.state.rollRequest,null,{timeout:90000});
                    }
                    assert.equal(count,mode==='empty'?0:mode==='chain'?2:1);
                }
                await prepare(type,'normal','reward');
                await confirm.waitFor();assert(await confirm.isDisabled());
                await page.click('.DiceListOpen');
                const ids=await page.evaluate(()=>review.session.game.state.pending.options.slice(0,review.session.game.state.pending.min).map(o=>o.id));
                for(const id of ids)await listTap(id);
                await page.click('.DiceListClose');assert(await confirm.isEnabled());await confirm.evaluate(button=>button.click());
                await page.waitForFunction(()=>!review.session.game.task,null,{timeout:90000});
                console.log(`PASS ${type} ${reducedMotion}: chain, shortage, empty, reward`);
            }
            assert.deepEqual(errors,[]);await page.close();
        }
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
