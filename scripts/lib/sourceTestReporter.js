import { writeFile } from 'node:fs/promises';

export default async function* report(source) {
    const tests = [];
    for await (const event of source) {
        const { type, data } = event;
        if (type === 'test:stdout' || type === 'test:stderr') yield data.message;
        if (type === 'test:pass' || type === 'test:fail') {
            const result = { name: data.name, nesting: data.nesting,
                status: type === 'test:pass' && !data.skip && !data.todo ? 'passed' : 'failed',
                durationMs: data.details.duration_ms, file: data.file, line: data.line,
                error: data.details.error?.message, errorStack: data.details.error?.stack,
                failureType: data.details.error?.failureType };
            tests.push(result);
            yield `${result.status}: ${result.name}\n`;
            if (result.status === 'failed' && result.errorStack) yield result.errorStack + '\n';
        }
    }
    await writeFile(process.env.MYPALETTE_TEST_REPORT, JSON.stringify({ complete: true, tests }, null, 2));
}
