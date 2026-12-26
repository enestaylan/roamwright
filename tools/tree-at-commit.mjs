// The source of an older commit beside a checkout's own packages, for a check that asks whether what fails now failed before: in memory, over the
// checkout's own files (`virtualSourceAt`), or on disk, where another process or another release of the engine must read it (`sourceAt`).
//
//   const before = virtualSourceAt(tree, commit, registerVirtualRoot);
//   const onDisk = sourceAt(tree, commit, { cleanups });
//   const kept = keptSourceAt(tree, commit);          // for one asked for again and again
//   const { base, files } = changedSince(tree);       // what a branch changed, and from where
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathsOfToday } from '../scripts/moved-paths.mjs';

const { askGit } = createRequire(import.meta.url)('./git-answers.cjs'),
  { withInput } = createRequire(import.meta.url)('./with-input.cjs'),
  NPM_KEPT = fileURLToPath(new URL('./npm-kept.sh', import.meta.url)),
  MOVED_PATHS = fileURLToPath(new URL('../scripts/moved-paths.mjs', import.meta.url)),
  INSTALL = ['--include=dev', '--ignore-scripts', '--no-audit', '--no-fund'];
const git = (tree, ...args) => askGit(tree, args).toString('utf8').trim(),
  linesOf = text => text.split('\n').filter(Boolean);

let roots = 0,
  today = null; // an older source is read beside the checkout's own engine, whose modules may have moved since

/**
 * What of a checkout's `src/` is not as a commit had it, its uncommitted and untracked files too.
 * @param {string} tree
 * @param {string} commit
 * @returns {{ added: string[], older: string[] }} The files that were not there, and those that read otherwise or are gone, from the checkout's root.
 */
export function sinceCommit(tree, commit) {
  const added = linesOf(git(tree, 'ls-files', '--others', '--exclude-standard', '--', 'src')),
    older = [];
  for (const line of linesOf(git(tree, 'diff', '--name-status', commit, '--', 'src'))) {
    const [[status], from, to = from] = line.split('\t');
    if (status === 'A' || status === 'R') added.push(to);
    if (status !== 'A') older.push(from);
  }
  return { added, older };
}

/**
 * A commit's `src/` in memory, for modules read in this process.
 * @param {string} tree The checkout.
 * @param {string} commit
 * @param {(root: string, src: string, overrides: Map<string, string | Buffer | null>) => string} register Has Node read what lies under `root` from `src`, but for
 *   `overrides`, by its path from there: another text, or null for a file that is not there. Answers the root.
 * @returns {string} The folder to import its modules from.
 */
export function virtualSourceAt(tree, commit, register) {
  const { added, older } = sinceCommit(tree, commit),
    overrides = new Map(added.map(file => [file.slice(4), null]));
  for (const file of older) {
    const text = askGit(tree, ['show', `${commit}:${file}`]);
    overrides.set(file.slice(4), file.endsWith('.js') ? (today ??= pathsOfToday())(text.toString('utf8')) : text);
  }
  return register(path.join(tree, 'node_modules', '.cache', `source-at-${++roots}`, 'src'), path.join(tree, 'src'), overrides);
}

function linkTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const [a, b] = [from, to].map(folder => path.join(folder, entry.name));
    if (entry.isDirectory()) linkTree(a, b);
    else
      try {
        linkSync(a, b);
      } catch {
        copyFileSync(a, b);
      }
  }
}

/**
 * A commit's `src/` on disk, in the checkout's own cache, beside its packages.
 * @param {string} tree The checkout.
 * @param {string} commit
 * @param {object} options
 * @param {(() => void)[]} options.cleanups Takes what removes it again.
 * @param {string | null} [options.engine] The engine's checkout, where that changed too: `engineCommit` of it stands beside the source.
 * @param {string | null} [options.engineCommit]
 * @param {boolean} [options.pinned=false] Without one: the engine that the commit's own lock pins is installed beside it.
 * @returns {string} The folder.
 */
export function sourceAt(tree, commit, { cleanups, engine = null, engineCommit = null, pinned = false }) {
  const kept = path.join(tree, 'node_modules', '.cache');
  mkdirSync(kept, { recursive: true });
  const at = mkdtempSync(path.join(kept, 'source-at-')),
    { added, older } = sinceCommit(tree, commit);
  cleanups.push(() => rmSync(at, { recursive: true, force: true }));
  linkTree(path.join(tree, 'src'), path.join(at, 'src'));
  for (const file of added) rmSync(path.join(at, file), { force: true });
  for (const file of older) {
    const target = path.join(at, file);
    rmSync(target, { force: true }); // the link broken first: the checkout's own file is the same one
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, askGit(tree, ['show', `${commit}:${file}`]));
  }
  if (engine) {
    const beside = path.join(at, 'node_modules', 'roamwright');
    mkdirSync(beside, { recursive: true });
    withInput(askGit(engine, ['archive', engineCommit]), stdin =>
      execFileSync('tar', ['-x', '-C', beside], { stdio: [stdin, 'ignore', 'inherit'] }),
    );
  } else if (pinned) {
    for (const file of ['package.json', 'package-lock.json'])
      writeFileSync(path.join(at, file), askGit(tree, ['show', `${commit}:${file}`]));
    execFileSync('sh', [NPM_KEPT, ...INSTALL], { cwd: at, stdio: ['ignore', 'ignore', 'pipe'] });
  }
  return path.join(at, 'src');
}

/**
 * A commit's `src/` on disk as `sourceAt` has it, kept for the next question about the same one: only the last commit asked for stays. What it
 * imports of the engine is the checkout's own, by the paths of today.
 * @param {string} tree The checkout.
 * @param {string} commit
 * @returns {string} The folder that holds `src/`.
 */
export function keptSourceAt(tree, commit) {
  const cache = path.join(tree, 'node_modules', '.cache', 'look-base'),
    at = path.join(cache, commit);
  if (!existsSync(path.join(at, 'package.json'))) {
    rmSync(cache, { recursive: true, force: true });
    mkdirSync(at, { recursive: true });
    withInput(askGit(tree, ['archive', commit, 'src']), stdin =>
      execFileSync('tar', ['-x', '-C', at], { stdio: [stdin, 'ignore', 'inherit'] }),
    );
    writeFileSync(path.join(at, 'package.json'), '{"type":"module"}');
  }
  execFileSync(process.execPath, [MOVED_PATHS, at], { stdio: 'ignore' });
  return at;
}

/**
 * What a checkout changed, whatever kind of file: those not committed yet too.
 * @param {string} tree
 * @param {string} [since] The commit to compare with; without it the one its branch left `main` at.
 * @returns {{ base: string, files: string[] }} That commit, and the files.
 */
export function changedSince(tree, since) {
  const base = since ? git(tree, 'rev-parse', since) : git(tree, 'merge-base', 'main', 'HEAD'),
    changed = linesOf(git(tree, 'diff', '--name-only', base)),
    untracked = linesOf(git(tree, 'ls-files', '-o', '--exclude-standard'));
  return { base, files: [...new Set([...changed, ...untracked])] };
}

/**
 * Whether a change leads to one of some files through what imports it.
 * @param {Iterable<string>} touched The files changed.
 * @param {Map<string, Iterable<string>>} importers Who imports each file.
 * @param {Set<string>} targets
 * @returns {boolean}
 */
export function reachesAny(touched, importers, targets) {
  const seen = new Set(touched),
    stack = [...seen];
  while (stack.length) {
    const file = stack.pop();
    if (targets.has(file)) return true;
    for (const parent of importers.get(file) ?? [])
      if (!seen.has(parent)) {
        seen.add(parent);
        stack.push(parent);
      }
  }
  return false;
}

/**
 * Runs jobs side by side, so many at a time.
 * @template T
 * @param {T[]} jobs Each is taken once.
 * @param {number} atOnce
 * @param {(job: T) => Promise<unknown>} run
 * @returns {Promise<void>} Once all are done.
 */
export async function sideBySide(jobs, atOnce, run) {
  const left = [...jobs];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      while (left.length) await run(left.shift());
    }),
  );
}
