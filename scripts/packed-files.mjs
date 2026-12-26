/**
 * Which files the package holds, as `npm pack` would put them in: asked of npm's own list maker, which answers in a second where
 * `npm pack --dry-run` reads and compresses every file first. An npm without it is asked the long way.
 * node scripts/packed-files.mjs [folder] prints them as JSON.
 * @module
 */
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, join } from 'node:path';

function npmsOwn() {
  for (const folder of process.env.PATH.split(delimiter)) {
    try {
      const its = createRequire(realpathSync(join(folder, 'npm')));
      return { list: its('npm-packlist'), Tree: its('@npmcli/arborist') };
    } catch {
      // no npm in this folder, or one laid out otherwise
    }
  }
  return null;
}

/** @param {string} folder The package's folder. @returns {Promise<string[]>} Its packed files, by their paths in it. */
export async function packedFiles(folder) {
  const npm = npmsOwn();
  if (npm) return (await npm.list(await new npm.Tree({ path: folder }).loadActual())).sort();
  const listed = JSON.parse(
    execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: folder, encoding: 'utf8', stdio: 'pipe' }),
  );
  const [{ files }] = Array.isArray(listed) ? listed : Object.values(listed); // by the package's name, in the newer npm
  return files.map(file => file.path).sort();
}

if (import.meta.main) console.log(JSON.stringify(await packedFiles(process.argv[2] ?? process.cwd())));
