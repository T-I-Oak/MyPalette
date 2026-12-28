const fs = require('node:fs');
const path = require('node:path');

// Verify dist through the existing origin without starting or replacing a server.
async function installBuiltAssetRoutes(page, base, options = {}) {
    if (!(options.enabled ?? process.env.MYPALETTE_VERIFY_DIST === '1')) return;
    const root = path.resolve(options.root ?? path.resolve(__dirname, '../../dist'));
    const baseUrl = new URL(base);
    if (!baseUrl.pathname.endsWith('/') || baseUrl.search || baseUrl.hash) throw Error('Expected a base URL ending in /');
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
        '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
    await page.route(`${baseUrl.origin}${baseUrl.pathname}**`, async route => {
        const request = new URL(route.request().url());
        if (request.origin !== baseUrl.origin || !request.pathname.startsWith(baseUrl.pathname)) throw Error('Outside build base');
        const relative = decodeURIComponent(request.pathname.slice(baseUrl.pathname.length));
        const file = path.resolve(root, relative || 'index.html');
        if (!file.startsWith(root + path.sep)) throw new Error(`Outside dist: ${file}`);
        await route.fulfill({ body: fs.readFileSync(file), contentType: mime[path.extname(file)] || 'application/octet-stream' });
    });
}

module.exports = { installBuiltAssetRoutes };
