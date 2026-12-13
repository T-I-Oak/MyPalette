const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const { journalViewports, browserUIAssumptions } = require('../lib/viewportCases.cjs');
const base = process.argv[2] || 'http://127.0.0.1:3001/MyPalette/';
const output = 'tmp_journal_history'; fs.mkdirSync(output, { recursive: true });
(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    const report = { browser: browser.version(), browserUIAssumptions, cases: [] };
    try {
        for (const motion of ['reduce', 'no-preference']) {
            const context = await browser.newContext({ viewport: journalViewports[0], reducedMotion: motion, hasTouch: true });
            const page = await context.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.addInitScript(() => {
                window.copiedImages = [];
                Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async items => {
                    window.copiedImages.push(await (await items[0].getType('image/png')).arrayBuffer().then(b => b.byteLength));
                } } });
            });
            await page.goto(new URL('tmp_journal_history_review.html', base).href);
            await page.locator('.TitleMenu button').first().click();
            await page.waitForSelector('[data-game-end-day]:enabled', { timeout: 90000 });
            await page.locator('#journal-history-review summary').click();
            await page.locator('#history-show').click();
            await page.waitForFunction(() => document.querySelector('.ResultJournal')?.inert === false);
            const reps = await page.evaluate(() => journalHistoryResult.representativePaintings.map(c => c.id));
            assert.deepEqual(reps, ['A01', 'A04', 'A03']);
            assert.equal(await page.locator('.ResultJournal .JournalEvent').count(), 17);
            assert.equal(await page.locator('.ResultJournal .JournalRepresentative').count(), 13);
            for (const language of ['ja', 'en']) {
                await page.locator('body > .SettingsButton').click();
                await page.locator(`[data-language="${language}"]`).click(); await page.locator('.SettingsClose').click();
                const rows = await page.locator('.ResultJournal .JournalEvent').evaluateAll(nodes => nodes.map(row => ({
                    sentence: row.querySelector('.JournalEventText').textContent,
                    id: row.querySelector('.JournalThumbnail')?.getAttribute('aria-label'),
                    badge: row.querySelector('.JournalRepresentative')?.textContent,
                    children: [...row.querySelector('p').children].map(n => n.className),
                })));
                assert.ok(rows.every(r => r.sentence.endsWith(language === 'ja' ? '。' : '.')));
                const expected = await page.evaluate(async () => {
                    const { cardName } = await import('./src/cardNames.js');
                    return journalHistoryResult.representativePaintings.map(c => cardName(c.id));
                });
                for (const row of rows) assert.equal(Boolean(row.badge), expected.includes(row.id));

                assert.ok(rows.filter(r => r.badge).every(r => r.children[0] === 'JournalEventText' && r.children[1].includes('JournalRepresentative')));
                assert.ok(rows.filter(r => r.badge).every(r => r.badge === (language === 'ja' ? '代表作品' : 'Representative paintings')));
                if (language === 'ja') {
                    for (const text of ['依頼を受けた。', '下描きをした。', '下絵を描いた。', '白紙に戻した。', '下描きに戻した。', '依頼を断った。', '完成させて出荷した。'])
                        assert.ok(rows.some(r => r.sentence.includes(text)), text);
                }
                for (const size of journalViewports) {
                    await page.setViewportSize(size);
                    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                    const geometry = await page.locator('.ResultJournal').evaluate(panel => {
                        const viewport = panel.querySelector('.JournalViewport');
                        viewport.scrollTop = viewport.scrollHeight;
                        return { box: panel.getBoundingClientRect().toJSON(), width: viewport.clientWidth, scrollWidth: viewport.scrollWidth,
                            minTextWidth: Math.min(...[...panel.querySelectorAll('.JournalEvent')].map(row => {
                                const style = getComputedStyle(row);
                                return row.clientWidth - (style.display === 'flow-root' ? 0 : row.firstElementChild.clientWidth + parseFloat(style.gap));
                            })),
                            end: viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1,
                            overflow: [...panel.querySelectorAll('.JournalEvent p')].some(p => p.scrollWidth > p.clientWidth + 1) };
                    });
                    assert.ok(geometry.box.x >= -1 && geometry.box.y >= -1 && geometry.box.right <= size.width + 1 && geometry.box.bottom <= size.height + 1, JSON.stringify(geometry));
                    assert.ok(geometry.minTextWidth >= 140, JSON.stringify({ size, geometry }));
                    assert.ok(geometry.end); assert.ok(!geometry.overflow); assert.ok(geometry.scrollWidth <= geometry.width + 1);
                    await page.locator('.ResultJournal .JournalDay').nth(1).evaluate(node => node.scrollIntoView({ block: 'start' }));
                    await page.screenshot({ path: `${output}/${language}-${motion}-${size.width}x${size.height}.png` });
                    report.cases.push({ language, motion, size, geometry });
                }
                const thumbnail = page.locator('.ResultJournal .JournalDay').nth(1).locator('.JournalThumbnail').first();
                await thumbnail.scrollIntoViewIfNeeded();
                const top = await page.locator('.ResultJournal .JournalViewport').evaluate(n => n.scrollTop);
                await thumbnail.click(); await page.waitForSelector('.GameCardDetail');
                await page.locator('.GameCardDetail .GameCardActions button').last().click();
                assert.equal(await page.locator('.ResultJournal .JournalViewport').evaluate(n => n.scrollTop), top);
                await page.waitForFunction(() => !document.querySelector('.ResultJournal .JournalActions button').disabled);
                await page.locator('.ResultJournal .JournalActions button').first().click();
                await page.waitForSelector('.ResultShareConfirm');
                await page.locator('.ResultShareConfirm button').last().click();
            }
            assert.equal(await page.evaluate(() => copiedImages.length), 2);
            assert.ok(await page.evaluate(() => copiedImages.every(n => n > 1000)));
            await page.locator('.ResultJournal .JournalActions button').last().click();
            assert.equal(await page.locator('.ResultJournal').count(), 0);
            await page.locator('.TitleMenu button').first().click();
            await page.waitForSelector('[data-game-end-day]:enabled', { timeout: 90000 });
            assert.equal(await page.locator('.ResultShareStage,.GameCardDetail').count(), 0);
            assert.deepEqual(errors, []); await context.close();
            console.log(`PASS ${motion}: both languages, 8 sizes, history, labels, punctuation, detail, PNG, exit/restart`);
        }
        fs.writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 2));
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
