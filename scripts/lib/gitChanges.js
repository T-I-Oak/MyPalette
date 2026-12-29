import { execFile, execFileSync } from 'node:child_process';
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

export async function collectGitChanges({ root, baseRef = 'master', allowUnknownBase = false }) {
    root = path.resolve(root);
    const head = (await gitOutput(root, ['rev-parse', '--verify', 'HEAD^{commit}'])).trim();
    if (await gitOutput(root, ['ls-files', '--unmerged', '-z'])) throw Error('blocked: unmerged index');
    let base, baseCommit, fallback;
    try {
        baseCommit = (await gitOutput(root, ['rev-parse', '--verify', `${baseRef}^{commit}`])).trim();
        base = (await gitOutput(root, ['merge-base', baseCommit, head])).trim();
        if (!base) throw Error('blocked: missing merge base');
    } catch (error) {
        if (!allowUnknownBase) throw error;
        base = null; baseCommit = null; fallback = `unknown common base: ${error.message}`;
    }
    const changes = [];
    if (base) changes.push(...changeRecords(await gitOutput(root, ['diff', '--name-status', '-z', '--find-renames', base, head, '--']), 'branch'));
    changes.push(...changeRecords(await gitOutput(root, ['diff', '--cached', '--name-status', '-z', '--find-renames', head, '--']), 'index'));
    changes.push(...changeRecords(await gitOutput(root, ['diff', '--name-status', '-z', '--find-renames', '--']), 'worktree'));
    const untracked = nul(await gitOutput(root, ['ls-files', '--others', '--exclude-standard', '-z']));
    changes.push(...untracked.map(file => ({ layer: 'untracked', status: '?', paths: [file] })));
    const index = await gitOutput(root, ['ls-files', '--stage', '-z']);
    const files = [...new Set([...nul(await gitOutput(root, ['ls-files', '-z'])), ...untracked])].sort();
    const contentHash = createHash('sha256');
    for (const file of files) {
        contentHash.update(file); contentHash.update('\0');
        try {
            const absolute = path.join(root, file), stat = await lstat(absolute);
            if (!stat.isFile() || stat.isSymbolicLink()) throw Error(`blocked: unsupported file or symlink: ${file}`);
            contentHash.update(await readFile(absolute));
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
            contentHash.update('<deleted>');
        }
        contentHash.update('\0');
    }
    return { root, baseRef, baseCommit, base, head, fallback: fallback ?? null, changes,
        paths: [...new Set(changes.flatMap(change => change.paths))].sort(), files,
        indexHash: createHash('sha256').update(index).digest('hex'), contentHash: contentHash.digest('hex') };
}

export async function readWorkingTree(repository) {
    const entries = await Promise.all(repository.files.map(async file => {
        if (!/\.(?:js|cjs|css)$/.test(file)) {
            try { await lstat(path.join(repository.root, file)); return [file, '']; }
            catch (error) { if (error.code === 'ENOENT') return null; throw error; }
        }
        try { return [file, await readFile(path.join(repository.root, file), 'utf8')]; }
        catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    }));
    return new Map(entries.filter(Boolean));
}

export async function readBaseTree(repository) {
    if (!repository.base) return new Map();
    const all = nul(await gitOutput(repository.root, ['ls-tree', '-r', '-z', repository.base])).map(record => {
        const tab = record.indexOf('\t');
        return { file: record.slice(tab + 1), oid: record.slice(0, tab).split(' ')[2] };
    });
    const result = new Map(all.map(record => [record.file, '']));
    const records = all.filter(record => /\.(?:js|cjs|css)$/.test(record.file));
    if (!records.length) return result;
    let buffer;
    try {
        buffer = execFileSync('git', ['cat-file', '--batch'], { cwd: repository.root, windowsHide: true,
            input: records.map(record => record.oid).join('\n') + '\n', maxBuffer: 64 * 1024 * 1024, timeout: 30000 });
    } catch (error) { throw Error(`blocked: base tree unavailable: ${error.message}`); }
    let offset = 0;
    for (const record of records) {
        const end = buffer.indexOf(10, offset), header = buffer.subarray(offset, end).toString(), size = Number(header.split(' ')[2]);
        if (end < 0 || !Number.isSafeInteger(size) || !header.includes(' blob ')) throw Error('blocked: invalid base blob');
        const text = buffer.subarray(end + 1, end + 1 + size).toString('utf8'); offset = end + 2 + size;
        result.set(record.file, text);
    }
    return result;
}
