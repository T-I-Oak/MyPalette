const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3001/MyPalette/';
fs.mkdirSync('tmp_result_journal', {recursive:true});
(async () => {
    const browser = await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge'});
    const report = [];
    try {
        const context = await browser.newContext({viewport:{width:1200,height:800},reducedMotion:'reduce',hasTouch:true});
        const page = await context.newPage();
        for (const count of [0,1,2,3,20,44]) {
            await page.goto(new URL('tmp_result_journal_review.html',base).href);
            await page.locator('.TitleMenu button').first().click();
            await page.waitForSelector('[data-game-end-day]:enabled',{timeout:90000});
            await page.locator('#result-review summary').click();
            await page.locator('#result-count').selectOption(String(count));
            await page.locator('#result-prepare').click();
            await page.waitForFunction(()=>document.querySelector('.ResultJournal')?.inert===false);
            assert.equal(await page.locator('.ResultJournal .JournalCoverTitle').textContent(),'アトリエ My Palette 作業日誌');
            assert.equal(await page.locator('.ResultJournal .JournalPainting').count(),count);
            const stable = await page.locator('.ResultJournal .JournalPaintings').count() ? await page.locator('.ResultJournal .JournalPainting').evaluateAll(nodes=>nodes.map(node=>node.style.transform)) : [];
            for (const size of require('../lib/viewportCases.cjs').journalViewports) {
                await page.setViewportSize(size);
                await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
                const paper=await page.locator('.ResultJournal .JournalViewport').boundingBox();
                assert.ok(Math.abs(paper.width/paper.height-66/52)<.005,`fixed journal ratio: ${JSON.stringify(paper)}`);
                assert.ok(paper.x>=0&&paper.y>=0&&paper.x+paper.width<=size.width+.5&&paper.y+paper.height<=size.height+.5);
                assert.ok(await page.locator('.ResultJournal .JournalCover').evaluate(node=>Math.abs(node.getBoundingClientRect().height-node.parentElement.clientHeight)<1));
                const fits = await page.locator('.ResultJournal .JournalPainting').evaluateAll(nodes=>nodes.every(node=>{
                    const a=node.getBoundingClientRect(),b=node.parentElement.getBoundingClientRect();
                    return a.x>=b.x-.5&&a.y>=b.y-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5;
                }));
                assert.ok(fits,`${count} paintings fit ${size.width}x${size.height}`);
                assert.deepEqual(await page.locator('.ResultJournal .JournalPainting').evaluateAll(nodes=>nodes.map(node=>node.style.transform)),stable);
                if ([0,3,44].includes(count)) await page.screenshot({path:`tmp_result_journal/cover-${count}-${size.width}x${size.height}.png`});
            }
            await page.setViewportSize({width:1200,height:800});
            const viewport=await page.locator('.ResultJournal .JournalViewport').boundingBox();
            const touch=await context.newCDPSession(page);
            const x=viewport.x+viewport.width*.65,start=viewport.y+viewport.height-80,end=viewport.y+80;
            await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:start}]});
            for(let i=1;i<=10;i++) await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:start+(end-start)*i/10}]});
            await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
            await page.waitForFunction(()=>document.querySelector('.ResultJournal .JournalViewport').scrollTop>0);
            await touch.detach();
            const thumb=await page.locator('.ResultJournal .JournalScrollControls .ScrollThumb').boundingBox(),track=await page.locator('.ResultJournal .JournalScrollControls .ScrollBar').boundingBox();
            await page.mouse.move(thumb.x+thumb.width/2,thumb.y+thumb.height/2);await page.mouse.down();
            await page.mouse.move(track.x+track.width/2,track.y+track.height,{steps:8});await page.mouse.up();
            assert.ok(await page.locator('.ResultJournal .JournalViewport').evaluate(node=>node.scrollHeight-node.clientHeight-node.scrollTop<2));
            const arrows = page.locator('.ResultJournal .JournalScrollControls .ScrollArrow');
            const bar = page.locator('.ResultJournal .JournalScrollControls .ScrollBar');
            assert.equal(await bar.evaluate(node => getComputedStyle(node).borderRadius), '3px');
            assert.equal(await bar.locator('.ScrollThumb').evaluate(node => getComputedStyle(node).borderRadius), '2px');
            assert.deepEqual(await arrows.evaluateAll(nodes => nodes.map(node => {
                const { color, backgroundColor } = getComputedStyle(node);
                return [color, backgroundColor];
            })), Array(2).fill(['rgb(255, 246, 223)', 'rgba(0, 0, 0, 0)']));
            const journalViewport = page.locator('.ResultJournal .JournalViewport');
            const bottom = await journalViewport.evaluate(node => node.scrollTop);
            await arrows.first().click();
            assert.ok(await journalViewport.evaluate(node => node.scrollTop) < bottom);
            await arrows.last().click();
            assert.ok(await journalViewport.evaluate((node, target) => Math.abs(node.scrollTop - target) < 2, bottom));
            await journalViewport.evaluate(node => { node.scrollTop = 0; });
            await page.waitForFunction(() => document.querySelector('.JournalScrollControls .ScrollBar').getAttribute('aria-valuenow') === '0');
            await page.mouse.click(track.x + track.width / 2, track.y + track.height - 2);
            assert.ok(await journalViewport.evaluate(node => node.scrollHeight - node.clientHeight - node.scrollTop < 2));
            await page.waitForTimeout(100);
            assert.ok(await page.locator('.ResultJournal .JournalRecap').innerText());
            await page.locator('.ResultJournal .JournalThumbnail').last().click();
            assert.equal(await page.locator('.GameCardDetail .GameCardActions button').count(),1);
            await page.locator('.GameCardDetail .GameCardActions button').click();
            report.push({count,fit:true,stable:true}); console.log(`PASS synthetic ${count}`);
        }
        await context.close();
        fs.writeFileSync('tmp_result_journal/layout-report.json',JSON.stringify(report,null,2));
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
