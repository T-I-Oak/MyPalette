export async function shareResultImage(blob, text, {
    navigatorRef = globalThis.navigator, FileCtor = globalThis.File, ClipboardItemCtor = globalThis.ClipboardItem,
} = {}) {
    const mobile = /Android|iPhone|iPad|iPod/i.test(navigatorRef.userAgent) ||
        (/Macintosh/i.test(navigatorRef.userAgent) && navigatorRef.maxTouchPoints > 1);
    if (!mobile) {
        if (!navigatorRef.clipboard?.write || !ClipboardItemCtor) throw Error('Image clipboard unavailable');
        await navigatorRef.clipboard.write([new ClipboardItemCtor({ 'image/png': blob })]);
        return 'copied';
    }
    if (!FileCtor || !navigatorRef.share) throw Error('File sharing unavailable');
    const files = [new FileCtor([blob], 'my-palette-result.png', { type: 'image/png' })];
    if (!navigatorRef.canShare?.({ files })) throw Error('PNG sharing unavailable');
    try { await navigatorRef.share({ files, title: 'My Palette', text }); return 'shared'; }
    catch (error) { if (error.name === 'AbortError') return 'cancelled'; throw error; }
}
