import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

export async function inputFingerprint(root, commonRoot) {
    const hash = createHash('sha256');
    async function tree(directory, prefix) {
        for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
            const name = `${prefix}/${entry.name}`, file = path.join(directory, entry.name);
            if (entry.isDirectory()) await tree(file, name);
            else { hash.update(name); hash.update('\0'); hash.update(await readFile(file)); hash.update('\0'); }
        }
    }
    for (const directory of ['src', 'public', 'scripts', 'tests']) await tree(path.join(root, directory), directory);
    for (const file of ['package.json', 'package-lock.json', 'vite.config.js', 'index.html', 'dev.html']) { hash.update(file); hash.update(await readFile(path.join(root, file))); }
    await tree(commonRoot, 'GameWorksOAK/src/lib');
    return hash.digest('hex');
}
