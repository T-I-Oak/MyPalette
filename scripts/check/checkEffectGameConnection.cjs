const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const settings = JSON.parse(fs.readFileSync('public/data/cards.json', 'utf8'));
for (const card of settings.cards) for (const step of card.steps) { step.playEffects = []; step.achievementEffects = []; }
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce' });
        const errors = [];
        page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
        await page.route(base, route => route.fulfill({ contentType: 'text/html', body: `
            <meta charset="utf-8"><body class="theme-atelier"><main class="LayoutScreen"><button id="toggle"></button></main><script type="module">
            import './src/ui/theme.css'; import './src/ui/textures.css'; import './src/ui/layout.css';
            import {mountGame} from './src/game/view.js';
            import {createLayoutScreen} from './src/ui/screenLayout/createLayoutScreen.js';
            import {createLayoutPresentation} from './src/game/layoutPresentation.js';
            import {initializeAppVersion} from './src/version.js';
            import './src/ui/states.css';import './src/ui/screenLayout/layout.css';
            initializeAppVersion();Math.random=()=>.23;
            const root=document.querySelector('main');
            const presentation=createLayoutPresentation(createLayoutScreen(root,document.querySelector('#toggle')));
            window.check=mountGame(root,${JSON.stringify(settings)},presentation);
            window.notices=[];
            new MutationObserver(()=>{
                for(const node of document.querySelectorAll('.EffectNotice'))
                if(!window.notices.some(event=>event.id===node.dataset.noticeId))
                    window.notices.push({id:node.dataset.noticeId,timing:node.className,rows:node.querySelectorAll('.EffectBodyRow').length});
            }).observe(document.body,{childList:true,subtree:true});
            </script>` }));
        await page.goto(base);
        const play = () => page.locator('.HandFixedActions').getByRole('button', { name: '着手', exact: true }).first();
        const notice = page.locator('.EffectNotice');
        await play().waitFor();
        assert.equal(await notice.count(), 0, 'ordinary daily draw and tickets are not notified');
        async function prepare(effects) {
            await page.evaluate(effects => {
                const g = window.check.session.game;
                g.step(g.state.hand[0]).playEffects = effects;
            }, effects);
        }
        await prepare([{ type: 'changeFame', amount: 2 }, { type: 'gainRerolls', count: 1 }]);
        await play().click();
        await notice.waitFor();
        assert.equal(await notice.locator('.EffectBodyRow').count(), 2);
        assert.equal(await play().isEnabled(), true, 'active notifications allow resolved card actions');
        await prepare([{ type: 'reroll' }]);
        await play().click();
        await page.locator('.EffectNotice[data-notice-id="2"]').waitFor();
        await page.locator('.PaletteEffectConfirm').waitFor();
        assert.ok(await notice.count() > 0, 'selection opens while notices remain');
        await page.locator('.DiceListOpen').click();
        await page.locator('.DiceListRow:not(.state-consumed) .DiceListVisual').first().click();
        await page.locator('.PaletteEffectConfirm').click();
        await page.locator('.DiceListClose').click();
        await page.waitForFunction(() => !window.check.session.game.task);
        assert.ok(await notice.count() > 0, 'choice resolves before toast expiry');
        await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
        // Activating a special face emits the parent and a grouped child notification.
        await page.evaluate(() => {
            const g = window.check.session.game, d = g.state.dice[0];
            d.faces[d.current] = { special: 'fame1' };
            g.step(g.state.hand[0]).playEffects = [{ type: 'activateSpecialFaces' }];
        });
        await play().click();
        await page.locator('.EffectNotice[data-notice-id="3"]').waitFor();
        await page.locator('.EffectNotice[data-notice-id="4"]').waitFor();
        assert.equal(await page.locator('.EffectNotice.special').count(), 1);
        assert.equal(await page.locator('.EffectNoticeGroup:not(.state-leaving)').count(), 1);
        assert.equal(await page.locator('.EffectNoticeGroup:not(.state-leaving) > .EffectNotice').count(), 2);
        await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
        await page.getByRole('button', { name: '今日の仕事を終える', exact: true }).click();
        await notice.waitFor();
        assert.ok((await notice.getAttribute('class')).includes('special'));
        assert.equal(await page.locator('.EffectNoticeGroup > .EffectNotice').count(), 1, 'day-end special is standalone');
        await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
        const count = await page.evaluate(() => window.notices.length);
        await page.waitForFunction(() => check.session.game.state.day === 2 && !check.session.game.state.rollRequest && document.querySelector('.HandFixedActions button:enabled'));
        assert.equal(await notice.count(), 0);
        assert.equal(await page.evaluate(() => window.notices.length), count, 'reserved effects do not notify twice');
        // A shortage only offers the remaining unused die; consumed dice stay owned.
        await page.evaluate(() => {
            const g = window.check.session.game;
            g.state.dice.forEach((die, index) => { die.used = index !== 0; });
            g.step(g.state.hand[0]).playEffects = [{ type: 'useDie', count: 5 }];
        });
        await play().click(); await notice.first().waitFor();
        await page.locator('.PaletteEffectConfirm').waitFor();
        assert.equal(await page.evaluate(() => check.session.game.state.pending.options.length), 1);
        await page.locator('.DiceListOpen').click();
        const remaining = await page.evaluate(() => check.session.game.state.pending.options[0].id);
        await page.locator(`.DiceListRow[data-die-id="${remaining}"] .DiceListVisual`).click();
        await page.locator('.PaletteEffectConfirm').click();
        await page.locator('.DiceListClose').click();
        assert.equal(await page.evaluate(() => window.check.session.game.state.dice.length), 3);
        await prepare([{ type: 'reroll' }]);
        await play().click(); await notice.first().waitFor();
        assert.equal(await page.locator('.GameChoice[open]').count(), 0);
        assert.equal(await page.evaluate(() => !!window.check.session.game.task), false, 'no-target effects finish without choosing');
        await page.waitForFunction(() => !document.querySelector('.EffectNotice'));
        // Disposal while a notice is active removes both its UI and timer.
        await prepare([{ type: 'changeFame', amount: -1 }]);
        await play().click(); await notice.first().waitFor();
        await page.evaluate(() => window.check.dispose());
        assert.equal(await page.locator('.EffectNoticeLayer').count(), 0);
        await page.waitForTimeout(1100);
        assert.equal(await page.locator('.EffectNoticeLayer').count(), 0);
        assert.deepEqual(errors, []);
        console.log('PASS: real game play, multiple effects, nonblocking notices, immediate choice, nested specials, reservation-only notices and disposal');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
