const { parseVerificationOptions } = require('./lib/verificationOptions.cjs');

async function runVerificationCommand(args = process.argv.slice(2)) {
    const options = parseVerificationOptions(args);
    const controller = new AbortController();
    const abort = () => controller.abort();
    process.on('SIGINT', abort); process.on('SIGTERM', abort);
    try {
        const { runFullVerification } = await import('./lib/fullVerification.js');
        return await runFullVerification({ ...options, signal: controller.signal });
    } finally {
        process.removeListener('SIGINT', abort); process.removeListener('SIGTERM', abort);
    }
}
module.exports = { runVerificationCommand };
if (require.main === module) runVerificationCommand().then(report => { process.exitCode = report.exitCode; })
    .catch(error => { console.error(error.message); process.exitCode = error.message.startsWith('blocked:') ? 2 : 1; });
