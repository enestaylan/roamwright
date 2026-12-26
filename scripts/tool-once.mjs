/**
 * Runs a tool of one version as `npx --yes <package>@<version> …` does, without starting npm once npx has fetched it:
 *   node scripts/tool-once.mjs prettier@3.6.2 --check a.js
 * npx keeps what it fetched under npm's cache, in `_npx`; that copy is started at once, and npx is asked only while there is none.
 * @module
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const KEPT = join(process.env.npm_config_cache ?? join(homedir(), '.npm'), '_npx');

/**
 * Where the script stands that starts a tool npx has fetched before.
 * @param {string} tool `<package>@<version>`.
 * @param {string} [kept] The folder npx keeps what it fetched in.
 * @returns {string | null} Null when npx never fetched that version.
 */
export function keptTool(tool, kept = KEPT) {
  const at = tool.lastIndexOf('@'),
    [name, version] = [tool.slice(0, at), tool.slice(at + 1)];
  let folders = [];
  try {
    folders = readdirSync(kept);
  } catch {
    // no npx has run on this machine yet
  }
  for (const folder of folders)
    try {
      const home = join(kept, folder, 'node_modules', name),
        { version: its, bin } = JSON.parse(readFileSync(join(home, 'package.json'), 'utf8'));
      if (its === version) return join(home, typeof bin === 'string' ? bin : bin[name.split('/').at(-1)]);
    } catch {
      // another tool's folder
    }
  return null;
}

if (import.meta.main) {
  const [tool, ...words] = process.argv.slice(2),
    script = keptTool(tool),
    ran = script
      ? spawnSync(process.execPath, [script, ...words], { stdio: 'inherit' })
      : spawnSync('npx', ['--yes', tool, ...words], { stdio: 'inherit' });
  if (ran.error) throw ran.error;
  process.exit(ran.status ?? 1);
}
