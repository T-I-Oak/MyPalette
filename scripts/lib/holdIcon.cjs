// Use native browser input so touch assertions run before touchend/click.
async function holdIcon(page, anchor, touch, inspect) {
    await anchor.scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const box = await anchor.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    if (touch) {
        const session = await page.context().newCDPSession(page);
        try {
            await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await inspect();
        } finally {
            await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await session.detach();
        }
    } else {
        await page.mouse.move(x, y); await page.mouse.down();
        try { await inspect(); } finally { await page.mouse.up(); }
    }
}
module.exports = { holdIcon };
