const assert = require('node:assert/strict');
const fs = require('node:fs');
const { version } = require('../../package.json');
const { chromium } = require(process.env.MYPALETTE_PLAYWRIGHT_MODULE || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:3000/MyPalette/';
const directory = 'tmp_result_share'; fs.mkdirSync(directory, { recursive: true });

async function createPreview({ language, count }) {
    window.shareReview?.dispose();
    const source = await (await fetch('/MyPalette/src/game/resultShare.js')).text();
    const path = source.match(/from\s*["']([^"']+i18n\.js[^"']*)["']/)[1];
    const localization = await import(path); localization.setLanguage(language);
    const { createResultJournal } = await import('/MyPalette/src/game/resultJournal.js');
    const { createResultShareImage } = await import('/MyPalette/src/game/resultShareImage.js');
    const { createRunJournal } = await import('/MyPalette/src/game/runJournal.js');
    const { document: settings } = await (await import('/MyPalette/src/settingsStorage.js')).loadSettings();
    const definitions = Object.fromEntries(settings.cards.map(card => [card.id, card]));
    const result = { day: 7, fame: count * 7, shipped: settings.cards.slice(0, count).map(card => ({ id: card.id, step: 3 })), definitions, representativePaintings: [], journal: createRunJournal().snapshot() };
    const journal = createResultJournal(document.body, result, () => journal.dispose());
    journal.panel.style.cssText = 'position:fixed;left:100px;top:30px;width:820px;z-index:var(--oak-layer-game)';
    document.body.append(journal.panel); journal.refresh(); window.shareReview = journal;
    const layout = JSON.stringify(journal.cover.layout);
    const blob = await createResultShareImage(result, journal.cover.layout, new AbortController().signal);
    const assertLayout = JSON.stringify(journal.cover.layout) === layout;
    const png = new Image(); png.src = URL.createObjectURL(blob); await png.decode();
    const data = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
    URL.revokeObjectURL(png.src);
    return { data, width: png.naturalWidth, height: png.naturalHeight, stable: assertLayout, text: journal.cover.element.textContent };

}

(async () => {
    const browser = await chromium.launch({ channel: process.env.MYPALETTE_BROWSER_CHANNEL || 'msedge' });
    const report = [];
    try {
        const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' }), errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.addInitScript(() => {
            window.shareArtworkSizes = [];
            const draw = CanvasRenderingContext2D.prototype.drawImage;
            CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
                if (source instanceof HTMLImageElement && source.classList.contains('JournalPainting')) {
                    window.shareArtworkSizes.push({ source: [source.naturalWidth, source.naturalHeight], displayed: [source.width, source.height], embedded: [this.canvas.width, this.canvas.height], draw: args });
                }
                return draw.call(this, source, ...args);
            };
        });
        await page.goto(base);
        for (const language of ['ja', 'en']) for (const count of [0, 1, 3, 45]) {
            const result = await page.evaluate(createPreview, { language, count });
            assert.equal(result.width, 1584); assert.equal(result.height, 1640); assert.equal(result.stable, true);
            fs.writeFileSync(`${directory}/${language}-${count}.png`, Buffer.from(result.data.split(',')[1], 'base64'));
            report.push({ language, count, ...result, data: undefined });
        }
        const artworkSizes = await page.evaluate(() => window.shareArtworkSizes);
        assert.ok(artworkSizes.length > 0);
        for (const size of artworkSizes) {
            const scale = Math.min(1, ...size.source.map((dimension, i) => size.displayed[i] * 2 / dimension));
            assert.deepEqual(size.embedded, size.source.map(dimension => Math.ceil(dimension * scale)), 'Painting embedding retains two samples per output pixel up to source resolution');
            assert.deepEqual(size.draw, [0, 0, ...size.embedded], 'The complete artwork must be scaled into the embedded canvas');
        }
        report.push({ artworkEmbedding: 'complete artwork with 2x sampling up to source resolution', count: artworkSizes.length });
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
        const share = page.locator('.JournalActions button').first();
        await share.waitFor(); await page.waitForFunction(() => !document.querySelector('.JournalActions button').disabled);
        await share.click(); await page.waitForSelector('.ResultShareConfirm');
        for (const key of ['Tab', 'Shift+Tab', 'Enter', 'Space']) {
            await page.keyboard.press(key);
            assert.equal(await page.locator('.ResultShareConfirm').isVisible(), true);
            assert.equal(await page.locator('.ResultShareConfirm :focus').count(), 0);
        }
        const clipboard = await page.evaluate(async () => {
            const items = await navigator.clipboard.read(); return items.flatMap(item => item.types);
        });
        assert.ok(clipboard.includes('image/png'));
        await page.screenshot({ path: `${directory}/copy-confirm.png` });
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.ResultShareConfirm').isVisible(), true);
        await page.locator('.ResultShareConfirm button').last().click();
        assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
        await page.evaluate(() => {
            window.pasteType = null;
            const target = document.createElement('div'); target.contentEditable = 'true'; target.id = 'paste-target';
            target.addEventListener('paste', event => { window.pasteType = event.clipboardData.files[0]?.type; event.preventDefault(); });
            document.body.append(target); target.focus();
        });
        await page.keyboard.press('Control+V'); await page.waitForFunction(() => window.pasteType === 'image/png');
        await page.evaluate(() => {
            document.querySelector('#paste-target').remove(); window.openedShare = [];
            window.open = (...args) => { window.openedShare.push(args); return null; };
        });
        await share.click(); await page.waitForSelector('.ResultShareConfirm');
        await page.locator('.ResultShareConfirm button').first().click();
        const opened = await page.evaluate(() => window.openedShare);
        assert.equal(opened.length, 1); assert.ok(new URL(opened[0][0]).searchParams.get('text').includes('https://t-i-oak.github.io/MyPalette/'));
        await page.evaluate(() => {
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async () => { throw new DOMException('denied', 'NotAllowedError'); } } });
        });
        await share.click(); await page.waitForFunction(() => document.querySelector('.ResultShareStatus').textContent.includes('Sharing failed'));
        await page.screenshot({ path: `${directory}/share-failed.png` });
        await page.evaluate(() => {
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: () => new Promise(resolve => { window.resolveShare = resolve; }) } });
        });
        await share.click(); assert.equal(await share.isDisabled(), true);
        await page.evaluate(async () => {
            const source = await (await fetch('/MyPalette/src/game/resultShare.js')).text();
            const path = source.match(/from\s*["']([^"']+i18n\.js[^"']*)["']/)[1];
            (await import(path)).setLanguage('ja');
        });
        await page.waitForFunction(() => !document.querySelector('.ResultShareStage'));
        assert.equal(await share.isDisabled(), true);
        await page.evaluate(() => window.resolveShare());
        await page.waitForFunction(() => !document.querySelector('.JournalActions button').disabled);
        assert.equal(await page.locator('.ResultShareConfirm').count(), 0);
        await share.click(); await page.evaluate(() => { window.shareReview.dispose(); window.resolveShare(); });
        await page.waitForTimeout(100); assert.equal(await page.locator('.ResultShareConfirm, .ResultShareStage').count(), 0);
        report.push({ clipboard: 'real PNG write/read/paste passed', explicitX: true, retry: true, languageDuringShare: true, disposeDuringShare: true });
        for (const mode of ['load-error', 'decode-error', 'timeout']) {
            const failure = await browser.newPage({ viewport: { width: 390, height: 844 } });
            if (mode === 'load-error') await failure.route('**/assets/paintings/**', route => route.abort());
            else await failure.addInitScript(mode => {
                const decode = HTMLImageElement.prototype.decode;
                HTMLImageElement.prototype.decode = function () {
                    if (this.src.includes('/assets/paintings/')) return mode === 'timeout' ? new Promise(() => {}) : Promise.reject(Error('Test decode failure'));
                    return decode.call(this);
                };
            }, mode);
            await failure.goto(base);
            const fallback = await failure.evaluate(createPreview, { language: 'ja', count: 3 });
            assert.equal(fallback.width, 1584); assert.equal(fallback.stable, true);
            fs.writeFileSync(`${directory}/${mode}.png`, Buffer.from(fallback.data.split(',')[1], 'base64'));
            await failure.close(); report.push({ fallback: mode, generated: true });
        }
        const failedLogo = await browser.newPage();
        await failedLogo.route('**/assets/my-palette-logo.png', route => route.abort()); await failedLogo.goto(base);
        await assert.rejects(failedLogo.evaluate(createPreview, { language: 'ja', count: 0 }), /Share logo unavailable/);
        await failedLogo.waitForFunction(() => document.querySelector('.ResultShareStatus').textContent.includes('共有できませんでした'));
        assert.equal(await failedLogo.locator('.ResultShareStage').count(), 0);
        await failedLogo.unroute('**/assets/my-palette-logo.png');
        await failedLogo.locator('.JournalActions button').first().click();
        await failedLogo.waitForFunction(() => !document.querySelector('.JournalActions button').disabled && !document.querySelector('.ResultShareStatus').textContent);
        await failedLogo.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: async () => {} } }));
        await failedLogo.locator('.JournalActions button').first().click(); await failedLogo.waitForSelector('.ResultShareConfirm');
        await failedLogo.screenshot({ path: `${directory}/copy-confirm-ja.png` });
        for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
            await failedLogo.setViewportSize(viewport);
            const bounds = await failedLogo.locator('.ResultShareConfirm').boundingBox();
            assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width && bounds.y + bounds.height <= viewport.height);
        }
        await failedLogo.close(); report.push({ logoFailure: 'retry passed without fallback' });
        fs.writeFileSync(`${directory}/gallery.html`, `<!doctype html><html lang="ja"><meta charset="utf-8"><title>結果シェアの生成PNG v${version}</title><style>body{font:16px system-ui;background:#eee8dc;margin:24px;color:#302c28}main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}img{width:100%}figure{margin:0}a{color:inherit}</style><h1>結果シェアの生成PNG / v${version}</h1><p>上段ロゴ・作業日誌・著作権。画像をクリックすると原寸PNGを開きます。</p><main>${['ja','en'].flatMap(language => [0,1,3,45].map(count => `<figure><figcaption>${language} / 出荷${count}枚</figcaption><a href="${language}-${count}.png"><img src="${language}-${count}.png"></a></figure>`)).join('')}</main></html>`);
        await page.goto(new URL(`${directory}/ja-3.png`, base).href);
        assert.equal(await page.locator('img').evaluate(image => image.naturalWidth), 1584);
        await page.goto(new URL(`${directory}/gallery.html`, base).href);
        await page.screenshot({ path: `${directory}/gallery.png`, fullPage: true });
        assert.deepEqual(errors, []);
        await page.close(); fs.writeFileSync(`${directory}/report.json`, JSON.stringify(report, null, 2));
        console.log('Share PNG: 0/1/3/45 paintings × Japanese/English passed.');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
