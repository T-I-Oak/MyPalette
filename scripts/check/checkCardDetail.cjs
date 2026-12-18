const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const settings = require('../../public/data/cards.json');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 390, height: 360 }, deviceScaleFactor: 2 });
        const errors = []; page.on('pageerror', error => { errors.push(error.message); console.error(error); });
        await page.route(base, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: `
            <body class="GameBrowserSurface"><main id="root"><section id="background"></section><section id="preserved" inert></section></main>
            <script type="module">
            import {preventBrowserZoom} from './src/ui/browserInteraction.js';
            import './src/ui/browserInteraction.css';
            preventBrowserZoom(document.body);
            import {cardName} from './src/cardNames.js';
            import {Card} from './src/game/Card.js';import {showCardDetail} from './src/game/cardDetail.js';
            import {cardActionButton} from './src/game/cardActions.js';
            import './src/game/view.css';import './src/ui/theme.css';import './src/ui/layout.css';import './src/ui/states.css';import './src/ui/textures.css';
            const definition=${JSON.stringify(settings.cards[0])};
            definition.steps[0] = { goals: [], playEffects: [], achievementEffects: [] };
            const source=new Card(definition.id);source.setFace(definition,0,0,()=>{});
            const root=document.querySelector('main');document.querySelector('#background').append(source.element);
            const hiddenAction={id:'hidden',label:'取得',visible:false,enabled:false,run(){throw new Error('hidden action');}};
            const hiddenButton=cardActionButton(hiddenAction);hiddenButton.id='hidden-action';root.append(hiddenButton);
            const disabledAction={id:'disabled',label:'無効操作',visible:true,enabled:false,run(){throw new Error('disabled action');}};
            const disabledButton=cardActionButton(disabledAction);disabledButton.id='disabled-action';root.append(disabledButton);
            window.detailCloseCount=0;window.executed=0;
            window.openDetail=()=>{
                window.detail=showCardDetail({root,label:()=>cardName(definition.id),source:source.element,
                    createDetail(selectedStep=0){const slot=document.createElement('div');slot.className='GameCardSlot';
                        const card=new Card(definition.id);card.setFace(definition,3,selectedStep,()=>{});
                        const actions=document.createElement('div');actions.className='GameCardActions';slot.append(card.element,actions);return slot;},
                    actions:()=>[hiddenAction,disabledAction,{id:'test',label:'実行',visible:true,enabled:true,run(){
                        if(detail.isOpen)throw new Error('action before close');executed++;}}],onClose(){detailCloseCount++;}});
            };
            window.ready=true;
            </script>` }));
        await page.goto(base); await page.waitForFunction(() => window.ready);
        async function iconLayer(card, count) {
            const canvas = card.locator('.PaintingIconLayer');
            await canvas.waitFor();
            assert.equal(await card.locator('canvas').count(), 1);
            const icons = card.locator('.PaintingIconFrame');
            assert.equal(await icons.count(), count);
            assert.ok(await icons.evaluateAll(frames => frames.every(frame => frame.parentElement.getAttribute('aria-label'))));
            return canvas.evaluate(node => {
                const { width, height } = node;
                const panel = node.parentElement, canvas = node.getBoundingClientRect(), ctx = node.getContext('2d');
                const ink = [...panel.querySelectorAll('.PaintingIconFrame')].every(frame => {
                    const rect = frame.getBoundingClientRect();
                    const x = Math.round((rect.left - canvas.left) * width / canvas.width);
                    const y = Math.round((rect.top - canvas.top) * height / canvas.height);
                    const w = Math.round(rect.width * width / canvas.width);
                    const h = Math.round(rect.height * height / canvas.height);
                    return ctx.getImageData(x, y, w, h).data.some((alpha, index) => index % 4 === 3 && alpha > 0);
                });
                return { width, ink, image: node.toDataURL() };
            });
        }
        assert.equal(await page.locator('#hidden-action').isVisible(), false);
        for (const attempt of [0, 1]) {
            await page.getByRole('tab', { name: 'Step 2', exact: true }).click();
            await page.evaluate(() => window.openDetail());
            const detail = page.locator('.GameCardDetail'); await detail.waitFor();
            assert.equal(await detail.getByRole('button', { name: '取得', exact: true }).count(), 0);
            const readState = button => ({ hidden: button.hidden, disabled: button.disabled, visible: getComputedStyle(button).display !== 'none' });
            assert.deepEqual(await detail.locator('button').filter({ hasText: '取得' }).evaluate(readState), await page.locator('#hidden-action').evaluate(readState));
            assert.deepEqual(await detail.getByRole('button', { name: '無効操作', exact: true }).evaluate(readState), await page.locator('#disabled-action').evaluate(readState));
            assert.equal(await detail.locator('.PaintingTab[aria-selected=true]').textContent(), 'Step 2');
            assert.equal(await detail.evaluate(node => node.tagName), 'DIV');
            assert.equal(await detail.evaluate(node => node.parentElement.matches('main')), true);
            const before = await iconLayer(detail, 5);
            assert.ok(before.ink);
            if (attempt === 0) {
                await page.setViewportSize({ width: 450, height: 460 });
                await page.waitForFunction(width => document.querySelector('.GameCardDetail .PaintingIconLayer').width > width, before.width);
                assert.ok((await iconLayer(detail, 5)).ink);
                await page.setViewportSize({ width: 390, height: 360 });
                await page.waitForFunction(width => document.querySelector('.GameCardDetail .PaintingIconLayer').width === width, before.width);
                for (const step of ['Done', 'Step 0']) {
                    await detail.getByRole('tab', { name: step, exact: true }).click();
                    assert.equal(await detail.locator('.PaintingIconLayer').count(), 0);
                }
            }
            await detail.getByRole('tab', { name: 'Step 1', exact: true }).click();
            const after = await iconLayer(detail, 4);
            assert.ok(after.ink);
            assert.notEqual(after.image, before.image);
            await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
            assert.equal(await page.evaluate(() => !document.activeElement.closest('.GameCardDetail')), true);
            const bounds = await detail.locator('.GameCardActions').evaluate(node => node.getBoundingClientRect().toJSON());
            assert.ok(bounds.bottom <= 360 && bounds.left >= 0 && bounds.right <= 390);
            await detail.getByRole('button', { name: '実行', exact: true }).click();
            assert.equal(await detail.count(), 0);
            assert.equal(await page.locator('#preserved').evaluate(node => node.inert), true);
            assert.equal(await page.locator('#background').evaluate(node => node.inert), false);
            assert.equal(await page.locator('.PaintingTab[aria-selected=true]').textContent(), 'Step 1');
        }
        await page.evaluate(() => window.openDetail());
        for (const key of ['Escape', 'Tab', 'Shift+Tab', 'Enter', 'Space', 'ArrowRight', 'ArrowLeft']) {
            await page.keyboard.press(key);
            assert.equal(await page.locator('.GameCardDetail').count(), 1, key + ' must not close the detail');
            assert.deepEqual(await page.evaluate(() => [detailCloseCount, executed]), [2, 2]);
        }
        await page.locator('.GameCardDetail').getByRole('button', { name: '閉じる', exact: true }).click();
        assert.equal(await page.locator('.GameCardDetail').count(), 0);
        await page.evaluate(() => { window.openDetail(); detail.close(); detail.close(); detail.refresh(); });
        assert.deepEqual(await page.evaluate(() => [detailCloseCount, executed]), [4, 2]);
        await page.evaluate(() => window.openDetail());
        await page.locator('.GameCardDetail .PaintingName').click();
        assert.equal(await page.locator('.GameCardDetail').count(), 1, 'card interior stays open');
        await page.locator('.GameCardDetail').click({ position: { x: 2, y: 2 } });
        assert.equal(await page.locator('.GameCardDetail').count(), 0, 'outside closes');
        assert.deepEqual(await page.evaluate(() => [detailCloseCount, executed]), [5, 2]);
        assert.equal(await page.locator('#background').evaluate(node => node.inert), false);
        assert.equal(await page.locator('#preserved').evaluate(node => node.inert), true);
        assert.deepEqual(errors, []);
        console.log('card detail: root overlay, repeat open, short viewport, tabs, focus, keyboard blocking including Escape, close-before-action, inert restoration, idempotent disposal passed');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
