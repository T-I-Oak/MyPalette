import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, lstat } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const execute = promisify(execFile);
export async function gitOutput(root, args) {
    try {
        const { stdout } = await execute('git', args, { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 64 * 1024 * 1024 });
        return stdout;
    } catch (error) { throw Error(`blocked: git ${args[0]} failed: ${error.stderr || error.message}`); }
}
const nul = text => text.split('\0').filter(Boolean);

function changeRecords(text, layer) {
    const fields = nul(text), changes = [];
    for (let i = 0; i < fields.length;) {
        const status = fields[i++], count = /^[RC]/.test(status) ? 2 : 1;
        const paths = fields.slice(i, i + count); i += count;
        if (!/^[ACDMRTUXB][0-9]*$/.test(status) || paths.length !== count) throw Error('blocked: malformed Git change record');
        changes.push({ layer, status, paths });
    }
    return changes;
}

export async function collectGitChanges({ root, baseRef = 'master' }) {
    root = path.resolve(root);
    const head = (await gitOutput(root, ['rev-parse', '--verify', 'HEAD^{commit}'])).trim();
    if (await gitOutput(root, ['ls-files', '--unmerged', '-z'])) throw Error('blocked: unmerged index');
    let base = null, baseCommit = null;
    if (baseRef !== null) {
        baseCommit = (await gitOutput(root, ['rev-parse', '--verify', baseRef + '^{commit}'])).trim();
        base = (await gitOutput(root, ['merge-base', baseCommit, head])).trim();
        if (!base) throw Error('blocked: missing merge base');
    }
    const changes = [];
    if (base) changes.push(...changeRecords(await gitOutput(root, ['diff', '--name-status', '-z', '--find-renames', base, head, '--']), 'branch'));
    changes.push(...changeRecords(await gitOutput(root, ['diff', '--cached', '--name-status', '-z', '--find-renames', head, '--']), 'index'));
    changes.push(...changeRecords(await gitOutput(root, ['diff', '--name-status', '-z', '--find-renames', '--']), 'worktree'));
    const untracked = nul(await gitOutput(root, ['ls-files', '--others', '--exclude-standard', '-z']));
    changes.push(...untracked.map(file => ({ layer: 'untracked', status: '?', paths: [file] })));
    const index = await gitOutput(root, ['ls-files', '--stage', '-z']);
    const files = [...new Set([...nul(await gitOutput(root, ['ls-files', '-z'])), ...untracked])].sort();
    const contentHash = createHash('sha256'), presentFiles = [];
    for (const file of files) {
        contentHash.update(file); contentHash.update('\0');
        try {
            const absolute = path.join(root, file), stat = await lstat(absolute);
            if (!stat.isFile() || stat.isSymbolicLink()) throw Error(`blocked: unsupported file or symlink: ${file}`);
            contentHash.update(await readFile(absolute));
            presentFiles.push(file);
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
            contentHash.update('<deleted>');
        }
        contentHash.update('\0');
    }
    return { root, baseRef, baseCommit, base, head, changes,
        paths: [...new Set(changes.flatMap(change => change.paths))].sort(), files, presentFiles,
        indexHash: createHash('sha256').update(index).digest('hex'), contentHash: contentHash.digest('hex') };
}
