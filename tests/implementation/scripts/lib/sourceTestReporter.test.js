import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineSourceTests } from '../../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { default: report } = await import('../../../../scripts/lib/sourceTestReporter.js');
        await t.test('report preserves output and failures and never counts skip or todo as passed', async t => {
            const directory = await mkdtemp(path.join(tmpdir(), 'palette-reporter-'));
            const previous = process.env.MYPALETTE_TEST_REPORT;
            t.after(async () => {
                if (previous === undefined) delete process.env.MYPALETTE_TEST_REPORT;
                else process.env.MYPALETTE_TEST_REPORT = previous;
                await rm(directory, { recursive: true, force: true });
            });
            process.env.MYPALETTE_TEST_REPORT = path.join(directory, 'result.json');
            async function* events() {
                yield { type: 'test:stdout', data: { message: 'fixture output\n' } };
                for (const [name, type, flags] of [['ok', 'test:pass', {}], ['skip', 'test:pass', { skip: true }],
                    ['todo', 'test:pass', { todo: true }], ['bad', 'test:fail', {}]]) {
                    yield { type, data: { name, nesting: 1, ...flags, details: { duration_ms: 2,
                        error: type === 'test:fail' ? new Error('fixture failure') : undefined } } };
                }
            }
            let output = ''; for await (const text of report(events())) output += text;
            const saved = JSON.parse(await readFile(process.env.MYPALETTE_TEST_REPORT, 'utf8'));
            assert.equal(saved.complete, true);
            assert.deepEqual(saved.tests.map(test => test.status), ['passed', 'failed', 'failed', 'failed']);
            assert.equal(saved.tests[3].error, 'fixture failure');
            assert.match(output, /fixture output/); assert.match(output, /fixture failure/);
        });
    },
});
