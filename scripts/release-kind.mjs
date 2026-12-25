// The kind of the next release, by semantic versioning (https://semver.org): what a world on the last one has to do for it.
//   major   something a world may use is gone or renamed: a module, an exported name, an option of a documented function.
//           The first release after a 0.x is one too: 1.0.0, from which the numbers mean this
//   minor   something was added, and nothing is gone
//   patch   neither: the same surface, mended or faster
// What a world may use is what package.json exports of geometry/, math/, motion/, rendering/ and runtime/, and index.js.
//
//   node scripts/release-kind.mjs [--at-least=<kind>] [<since>] [<until>]   # by default the last tag and HEAD; prints the kind, and
//                                                                           # on stderr why
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHELVES = ['index.js', 'geometry', 'math', 'motion', 'rendering', 'runtime'];
const KINDS = ['patch', 'minor', 'major'];

/**
 * What a module offers a world.
 *
 * @param {string} file Its path in the engine.
 * @param {string} text Its source.
 * @returns {Set<string>} The path, each name it exports, and each option its comments document.
 */
export function offeredBy(file, text) {
  const offered = new Set([file]);
  for (const [, name] of text.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/gm))
    offered.add(`${file} ${name}`);
  for (const [, list] of text.matchAll(/^export\s*\{([^}]*)\}/gm))
    for (const one of list.split(',')) {
      const name = one
        .trim()
        .split(/\s+as\s+/)
        .at(-1);
      if (name) offered.add(`${file} ${name}`);
    }
  for (const [, option] of text.matchAll(/@param\s+\{[^\n]*?\}\s+\[?(\w+\.[\w.]+)/g)) offered.add(`${file} option ${option}`);
  return offered;
}

/**
 * The kind of a release, from what the engine offered at the last one and offers now.
 *
 * @param {Set<string>} before Of all its modules, at the last release (offeredBy).
 * @param {Set<string>} after The same now.
 * @param {string} version The last release's.
 * @returns {{ kind: string, gone: string[], added: string[] }} The kind, and what is gone and was added.
 */
export function kindOf(before, after, version) {
  const gone = [...before].filter(one => !after.has(one)),
    added = [...after].filter(one => !before.has(one));
  const kind = gone.length || version.startsWith('0.') ? 'major' : added.length ? 'minor' : 'patch';
  return { kind, gone, added };
}

/**
 * The higher of two kinds.
 *
 * @param {string} one patch, minor or major.
 * @param {string} other The same; one that is empty counts for nothing.
 * @returns {string} The one that asks more of a world.
 */
export const higher = (one, other) => KINDS[Math.max(KINDS.indexOf(one), KINDS.indexOf(other))];

function offeredAt(root, rev) {
  const git = (words, input) => execFileSync('git', ['-C', root, ...words], { input, maxBuffer: 1 << 28 });
  const files = git(['ls-tree', '-r', '--name-only', rev, '--', ...SHELVES])
    .toString()
    .split('\n')
    .filter(file => file.endsWith('.js'));
  const all = git(['cat-file', '--batch'], files.map(file => `${rev}:${file}\n`).join(''));
  const offered = new Set();
  let at = 0;
  for (const file of files) {
    const head = all.indexOf(10, at),
      size = Number(all.toString('utf8', at, head).split(' ')[2]);
    for (const one of offeredBy(file, all.toString('utf8', head + 1, head + 1 + size))) offered.add(one);
    at = head + size + 2;
  }
  return offered;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const git = (...words) => execFileSync('git', ['-C', root, ...words], { encoding: 'utf8' }).trim();
  const words = process.argv.slice(2),
    atLeast = words[0]?.startsWith('--at-least=') ? words.shift().slice('--at-least='.length) : '';
  const [since = git('describe', '--tags', '--abbrev=0'), until = 'HEAD'] = words;
  const { version } = JSON.parse(git('show', `${since}:package.json`));
  const { kind, gone, added } = kindOf(offeredAt(root, since), offeredAt(root, until), version);
  const some = list => `${list.length}${list.length ? ` (${list.slice(0, 4).join('; ')}${list.length > 4 ? '; ...' : ''})` : ''}`;
  console.error(`release: ${kind} after ${version}: gone ${some(gone)}, added ${some(added)}`);
  console.log(higher(kind, atLeast));
}
