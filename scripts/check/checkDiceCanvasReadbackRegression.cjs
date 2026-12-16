const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const base = process.argv[2];
if (!base) throw Error('Usage: node scripts/check/checkDiceCanvasReadbackRegression.cjs <devURL>');
const checker = path.resolve(__dirname, 'checkDiceCanvasReadback.cjs');
const output = fs.mkdtempSync(path.resolve('tmp_dice_canvas_regression-'));
const baseline = path.join(output, 'baseline.json');
const results = [];
function run(name, source, capture = false) {
    const cwd = path.join(output, name);
    fs.mkdirSync(cwd);
    const result = spawnSync(process.execPath, [checker, base, source, ...(capture ? ['--capture'] : [])],
        { cwd, env: process.env, encoding: 'utf8', timeout: 120000, maxBuffer: 1024 * 1024 });
    fs.writeFileSync(path.join(cwd, 'stdout.log'), result.stdout || '');
    fs.writeFileSync(path.join(cwd, 'stderr.log'), result.stderr || '');
    if (result.error) throw result.error;
    assert.equal(result.signal, null);
    results.push({ name, exitCode: result.status });
    return { ...result, artifacts: path.join(cwd, 'tmp_dice_canvas_readback') };
}

try {
    assert.equal(run('capture', baseline, true).status, 0, 'Capture must succeed');
    const exact = run('exact', baseline);
    assert.equal(exact.status, 0, 'Identical images and masks must succeed');
    assert.match(exact.stdout, /PASS:/);
    const success = JSON.parse(fs.readFileSync(path.join(exact.artifacts, 'result.json')));
    assert.equal(success.exactImagesAndHitMasks, true);
    for (const kind of ['flipped-bit', 'shorter-mask', 'longer-mask']) {
        const data = JSON.parse(fs.readFileSync(baseline));
        const sample = data.samples[0];
        if (kind === 'flipped-bit') sample.hits = (sample.hits[0] === '0' ? '1' : '0') + sample.hits.slice(1);
        if (kind === 'shorter-mask') sample.hits = sample.hits.slice(0, -1);
        if (kind === 'longer-mask') sample.hits += '0';
        const changed = path.join(output, `${kind}.json`);
        fs.writeFileSync(changed, JSON.stringify(data));
        const different = run(kind, changed);
        const comparison = JSON.parse(fs.readFileSync(path.join(different.artifacts, 'comparison.json')));
        assert.equal(comparison.exactPixels, true, `${kind}: image pixels must remain identical`);
        assert.equal(comparison.exactHitMasks, false, `${kind}: mask mismatch must be detected`);
        assert.equal(different.status, 1, `${kind}: mask-only mismatch must fail`);
        assert.doesNotMatch(different.stdout, /PASS:/);
        assert.equal(fs.existsSync(path.join(different.artifacts, 'result.json')), false, 'Must not write a success result');
    }
    console.log('PASS: exact images/masks succeed; mask-only bit and length differences fail without a success result');
} catch (error) {
    console.error(error); process.exitCode = 1;
} finally {
    fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify({ status: process.exitCode ? 'failed' : 'passed', results }, null, 2));
    console.log(`Regression evidence: ${output}`);
}
