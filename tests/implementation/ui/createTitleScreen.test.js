import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

const source = new URL("../../../src/ui/createTitleScreen.js", import.meta.url);

export default defineSourceTests(import.meta.url, {
    files: ['public/assets/title', 'public/assets/my-palette-logo.png'],

    async always(t, context) {
        const { openSourcePage } = await import('../../helpers/sourcePage.js');
        for (const viewport of [{ width: 390, height: 844 }, { width: 1200, height: 800 }]) await t.test('メニュー差替え・クリック・著作権リンクと画面内配置 ' + viewport.width, async t => {
            const { page } = await openSourcePage(t, context, { viewport });
            const result = await page.evaluate(async () => {
                await import('/MyPalette/src/ui/theme.css'); await import('/MyPalette/src/ui/textures.css');
                const { createTitleScreen } = await import('/MyPalette/src/ui/createTitleScreen.js');
                document.documentElement.style.height = '100%'; document.body.style.cssText = 'margin:0;height:100%'; document.body.className = 'theme-atelier';
                const title = createTitleScreen('fixture'), clicked = []; document.body.append(title.screen);
                title.setMenuItems([{ label: 'Start', artwork: '/MyPalette/assets/title/start-painting.webp', onSelect: () => clicked.push('old') }]);
                title.setMenuItems(['Start', 'Records', 'Gallery'].map(label => ({ label, artwork: '/MyPalette/assets/title/start-painting.webp', onSelect: () => clicked.push(label) })));
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const buttons = [...title.screen.querySelectorAll('.TitleMenuButton')]; buttons[1].click();
                const link = title.screen.querySelector('.TitleMetadata a');
                return { count: buttons.length, clicked, href: link.href, target: link.target, rel: link.rel, metadata: title.screen.querySelector('.TitleMetadata').textContent,
                    visible: buttons.every(button => { const r = button.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }) };
            });
            assert.deepEqual(result, { count: 3, clicked: ['Records'], href: 'https://t-i-oak.github.io/GameWorksOAK/', target: '_blank', rel: 'noopener noreferrer', metadata: '© T.I.OAK 2027 | GameWorks OAKvfixture', visible: true });
        });
    }
});
