async function checkVerificationCommand(args = process.argv.slice(2), injected = {}) {
    if (args.length !== 1 || !args[0] || args[0].startsWith('-')) throw Error('blocked: specify exactly one result.json path');
    const check = injected.check ?? (await import('./lib/verificationEvidence.js')).checkVerificationResult;
    return check(args[0]);
}
module.exports = { checkVerificationCommand };
if (require.main === module) checkVerificationCommand().then(result => {
    console.log(JSON.stringify(result, null, 2)); process.exitCode = result.exitCode;
}).catch(error => { console.error(error.message); process.exitCode = 2; });
