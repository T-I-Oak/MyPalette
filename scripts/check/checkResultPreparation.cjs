const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.MYPALETTE_PLAYWRIGHT_MODULE||'playwright');
const base=process.argv[2]||'http://127.0.0.1:3001/MyPalette/';
(async()=>{
    const browser=await chromium.launch({channel:process.env.MYPALETTE_BROWSER_CHANNEL||'msedge'});
    const report=[];
    try {
        for(const mode of ['fast','slow','failed','timeout','dispose','resize','expand-dispose']) {
            const context=await browser.newContext({viewport:{width:1200,height:800},reducedMotion:'no-preference'});
            const page=await context.newPage();
            if(['slow','failed','timeout','dispose'].includes(mode)) await page.route(/\/assets\/paintings\//,async route=>{
                if(mode==='failed') return route.abort();
                await new Promise(resolve=>setTimeout(resolve,mode==='slow'?1800:6000));
                try {await route.continue();} catch(error) {if(!page.isClosed())throw error;}
            });
            await page.goto(base);
            await page.evaluate(async()=>{
                const {createResultScreen}=await import('/MyPalette/src/game/resultScreen.js');
                const {document:settings}=await (await import('/MyPalette/src/settingsStorage.js')).loadSettings();
                const root=document.createElement('section'),source=document.createElement('div');
                source.className='InfoDay texture-journal-page';source.style.cssText='position:fixed;left:20px;top:20px;width:66px;height:52px';
                source.textContent='Day 1';root.append(source);document.body.append(root);
                const definitions=Object.fromEntries(settings.cards.map(card=>[card.id,card]));
                window.preparation={root,source,ready:false,screen:createResultScreen(root,{onExit(){},onReady(){preparation.ready=true;preparation.elapsed=performance.now()-preparation.start;}})};
                const observer=new MutationObserver(()=>{
                    const overlay=root.querySelector('.ResultScreen'),paper=root.querySelector('.ResultJournal .JournalViewport');
                    if(paper&&overlay.classList.contains('state-expanding')&&!overlay.classList.contains('state-preparing')&&!preparation.firstVisible) {
                        const shown=paper.getBoundingClientRect(),origin=source.getBoundingClientRect();
                        preparation.firstVisible={x:shown.x,y:shown.y,width:shown.width,height:shown.height,origin:origin.toJSON()};
                    }
                });
                observer.observe(root,{subtree:true,attributes:true,attributeFilter:['class']});
                preparation.start=performance.now();preparation.screen.begin();
                preparation.promise=preparation.screen.show({day:1,fame:9,shipped:[{id:'A01',step:3}],definitions,representativePaintings:[{id:'A01',step:0}],
                    journal:{requests:[{day:1,order:1,card:{id:'A01',step:0}}],progress:[],declines:[],credit:null}});
            });
            assert.equal(await page.evaluate(()=>preparation.source.inert),true);
            if(mode==='resize'||mode==='expand-dispose') await page.waitForSelector('.ResultScreen.state-expanding');
            if(mode==='resize') await page.setViewportSize({width:390,height:844});
            if(mode==='dispose'||mode==='expand-dispose') {
                if(mode==='dispose')await page.waitForTimeout(150);
                await page.evaluate(()=>preparation.screen.dispose());
                await page.evaluate(()=>preparation.promise);
                assert.equal(await page.locator('.ResultScreen').count(),0);
                assert.equal(await page.evaluate(()=>preparation.source.inert),false);
                report.push({mode,cancelled:true});
            } else {
                await page.waitForFunction(()=>preparation.ready,null,{timeout:12000});
                const result=await page.evaluate(()=>({elapsed:preparation.elapsed,failed:!!preparation.root.querySelector('img.state-unavailable'),source:preparation.source.style.visibility}));
                const first=await page.evaluate(()=>preparation.firstVisible);
                assert.ok(first,'captures the first visible expansion state');
                for(const key of ['x','y','width','height']) assert.ok(Math.abs(first[key]-first.origin[key])<1,`first visible journal starts at source ${key}: ${JSON.stringify(first)}`);
                assert.ok(result.elapsed>=1850,`${mode}: respects GAME OVER minimum and expansion`);
                if(['failed','timeout'].includes(mode))assert.equal(result.failed,true);
                if(mode==='timeout')assert.ok(result.elapsed>=4500&&result.elapsed<9000);
                assert.equal(result.source,'hidden');
                await page.evaluate(()=>preparation.screen.dispose());
                assert.equal(await page.evaluate(()=>preparation.source.style.visibility),'');
                report.push({mode,...result});
            }
            console.log(`PASS preparation ${mode}`);await context.close();
        }
        fs.mkdirSync('tmp_result_journal',{recursive:true});fs.writeFileSync('tmp_result_journal/preparation-report.json',JSON.stringify(report,null,2));
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
