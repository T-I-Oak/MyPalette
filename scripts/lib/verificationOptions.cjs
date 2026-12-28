function parseVerificationOptions(args) {
    const result = { full: true, plan: false }, seen = new Set();
    for (let i = 0; i < args.length; i++) {
        const flag = args[i];
        if (!['--full', '--plan'].includes(flag) || seen.has(flag)) throw Error(`blocked: unknown or duplicate argument: ${flag}`);
        seen.add(flag);
        if (flag === '--full') continue;
        if (flag === '--plan') { result.plan = true; continue; }
    }
    return result;
}
module.exports = { parseVerificationOptions };
