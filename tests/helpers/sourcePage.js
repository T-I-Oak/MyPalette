import assert from 'node:assert/strict';

export async function openSourcePage(t, context, options) {
    const { page, url } = await context.openPage(t, options);
    await page.route(url, route => route.fulfill({ contentType: 'text/html',
        body: '<!doctype html><html lang="ja"><head><meta charset="utf-8"></head><body></body></html>' }));
    await page.goto(url);
    return { page, url };
}

export async function evaluateSource(t, context, evaluate, options) {
    const { page } = await openSourcePage(t, context, options), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const result = await page.evaluate(evaluate);
    assert.deepEqual(errors, [], 'isolated component must not raise page errors');
    return result;
}
