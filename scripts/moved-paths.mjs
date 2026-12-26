// Rewrites every path to a module that has moved to another folder: imports, links in comments, pages, tests, docs and configs, in the
// engine and in the world built on it. Where a module stands now is told by the table of moves (moved-modules.txt beside this script: old
// path, new path); a path the table does not name takes the one module of its file name in the same area (geometry/, motion/, ...), or else
// the only one in any area.
//
//   node roamwright/scripts/moved-paths.mjs            # the engine this script stands in, and the world whose checkout holds it
//   node roamwright/scripts/moved-paths.mjs <tree>...  # these checkouts, against the modules of this script's engine
//   --check                                            # writes nothing, and exits 1 when a file names an old path
//   --move <table>                                     # first moves the modules a table of the same form names, with git, and keeps its rows
//
// A name that went to another module while its old one stayed is taken from there by the same run (moved-names.mjs, moved-names.txt).
//
// What it has rewritten it formats too.
//
// For a branch that was open while modules moved: merge, and run it before you mend a conflict by hand. Git carries the branch's edits to
// where the module stands now, and a file in conflict is merged anew with the paths of both sides made new, so that only true conflicts
// stay. It names each file it changes, and each path it can find no module for: one that was renamed or is gone, which is left to you, or
// a test's made-up one.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readNames, withMovedNames } from './moved-names.mjs';

const AREAS = 'geometry|math|motion|rendering|runtime';
const READ = /\.(?:[cm]?js|md|html|css|sh|py|ya?ml|json|txt|mk)$/;
const LOCKS = /(?:^|\/)package-lock\.json$/;
const TABLE = /(?:^|\/)moved-(?:modules|names)\.txt$/;
const PRETTIER = 'prettier@3.6.2'; // as scripts/format.sh
// a relative module path in quotes, with the word of an import before it, and one written from the engine's root, with its ending or
// without (a link: `geometry/land/dune!`); a page of docs/ writes its links `](../geometry/...)`
const RELATIVE = /(\b(?:from|import)\s*\(?\s*)?(['"`])(\.{1,2}\/[^'"`\s*]+\.js)\2/g;
const FROM_ROOT = new RegExp(
  `(?<![\\w./-])((?:\\.{0,2}/)*roamwright/|(?<=\\]\\()(?:\\.\\./)+)?((?:${AREAS})(?:/[a-z0-9-]+)+)(\\.js)?(?![\\w/-]|\\.\\w)`,
  'g',
);
const AREA_IN_AREA = new RegExp(`^(?:${AREAS})/(?=(?:${AREAS})/)`);

/**
 * The table of moves as a map.
 *
 * @param {string} text A row a move: the old path, a space, the new one. Lines that begin with `#` are words for the reader.
 * @returns {Map<string, string>} The new path of each old one.
 */
export const readMoves = text =>
  new Map(
    text
      .split('\n')
      .filter(line => line.trim() && !line.startsWith('#'))
      .map(line => line.trim().split(/\s+/)),
  );

/**
 * Where a module stands now.
 *
 * @param {string} path A module's path from the engine's root, as `geometry/dune.js`.
 * @param {Set<string>} modules The paths of all modules there are.
 * @param {Map<string, string>} [moves] The table of moves ({@link readMoves}).
 * @returns {string | null} The path itself when a module stands there, else that of the module that moved, or null when no single one has
 *   its name.
 */
export function movedTo(path, modules, moves = new Map()) {
  let told = path; // a module may have moved more than once
  for (let step = 0; step < moves.size && !modules.has(told) && moves.has(told); step++) told = moves.get(told);
  if (modules.has(told)) return told;
  const name = posix.basename(path),
    named = [...modules].filter(module => posix.basename(module) === name),
    near = named.filter(module => module.split('/')[0] === path.split('/')[0]);
  if (name === 'index.js') return null;
  return near.length === 1 ? near[0] : named.length === 1 ? named[0] : null;
}

/**
 * One file's text with every path to a moved module made new.
 *
 * @param {string} text The file's text.
 * @param {object} options
 * @param {(path: string) => string | null} options.moved Where the module of a path stands now ({@link movedTo}).
 * @param {string | null} [options.at=null] The file's own path from the engine's root, for a file of the engine: its relative paths are read
 *   from there.
 * @param {Set<string>} [options.folders] The folders of modules, which a path without an ending may name.
 * @returns {{ text: string, lost: string[] }} The text, and each path that leads to no module and to none of that name.
 */
export function withMovedPaths(text, { moved, at = null, folders = new Set() }) {
  const lost = [];
  let out = text;
  if (at !== null) {
    out = out.replace(RELATIVE, (whole, word = '', quote, path) => {
      // a way to `../motion/`, written while this file stood straight in its area, leads from its folder to an area inside an area
      const written = posix.join(posix.dirname(at), path),
        from = written.replace(AREA_IN_AREA, '');
      if (!new RegExp(`^(?:${AREAS})/`).test(from)) return whole;
      const to = moved(from);
      if (to === null) lost.push(from);
      if (to === null || to === written) return whole;
      if (!word && to.split('/')[0] !== from.split('/')[0]) return whole; // no import: as likely a file of the reader's own, of that name
      const way = posix.relative(posix.dirname(at), to);
      return `${word}${quote}${way.startsWith('.') ? way : `./${way}`}${quote}`;
    });
  }
  out = out.replace(FROM_ROOT, (whole, root = '', path, ending = '', where, all) => {
    const linked = all[where + whole.length] === '!', // a `!` behind it links to the module, though a folder has its name
      to = ending || linked || !folders.has(path) ? moved(`${path}.js`) : null;
    if (to === null && root && ending) lost.push(`${path}.js`);
    if (to !== null && at === null && !root && to.split('/')[0] !== path.split('/')[0]) return whole; // a world's own word, or a test's made-up file
    return to === null ? whole : root + (ending ? to : to.slice(0, -'.js'.length));
  });
  return { text: out, lost };
}

const filesOf = tree => {
  const top = spawnSync('git', ['-C', tree, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim();
  // (a plain folder, as an older source laid out beside this one: all that stands in it)
  const files =
    top && realpathSync(top) === realpathSync(tree)
      ? execFileSync('git', ['-C', tree, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n')
      : readdirSync(tree, { recursive: true }).filter(file => statSync(join(tree, file)).isFile());
  return [...new Set(files)].filter(file => file && existsSync(join(tree, file)));
};

const conflictsIn = text => text.split(/^<{7} /m).length - 1;

// A file in conflict, merged anew with `renew` run over the branch's side, the other's and their base; null when it is not in conflict,
// lacks a side, or somebody has begun to mend it.
function mergedAnew(tree, file, text, renew) {
  if (!conflictsIn(text)) return null;
  const git = (...args) => spawnSync('git', ['-C', tree, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }).stdout,
    stages = [2, 1, 3].map(stage => git('show', `:${stage}:${file}`));
  if (!stages.every(Boolean)) return null;
  const folder = mkdtempSync(join(tmpdir(), 'moved-paths-'));
  const merge = sides => {
    const files = sides.map((side, i) => join(folder, `${i}`));
    files.forEach((path, i) => writeFileSync(path, sides[i]));
    return git('merge-file', '-p', '--diff-algorithm=histogram', '-L', 'this branch', '-L', 'before', '-L', 'merged in', ...files);
  };
  try {
    return conflictsIn(merge(stages)) === conflictsIn(text) ? merge(stages.map(renew)) : null;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const OWN = realpathSync(fileURLToPath(new URL('../', import.meta.url)));

// Where each module of this engine stands today, whatever its path was.
function modulesOf(engine) {
  const tableOf = (name, read) => (existsSync(join(engine, name)) ? read(readFileSync(join(engine, name), 'utf8')) : new Map()),
    moves = tableOf('scripts/moved-modules.txt', readMoves),
    modules = new Set(filesOf(engine).filter(file => new RegExp(`^(?:${AREAS})/.*\\.js$`).test(file))),
    known = new Map();
  return {
    names: tableOf('scripts/moved-names.txt', readNames),
    folders: new Set([...modules].map(module => posix.dirname(module))),
    moved: path => {
      if (!known.has(path)) known.set(path, movedTo(path, modules, moves));
      return known.get(path);
    },
  };
}

/**
 * For a tool that reads a world's older source beside this engine, as a check that compares a branch with what it was cut from.
 *
 * @returns {(text: string) => string} Gives a file's text with the engine's paths of today.
 */
export function pathsOfToday() {
  const options = modulesOf(OWN);
  return text => withMovedNames(withMovedPaths(text, options).text, options);
}

// The checkout that holds this engine, when it stands in a world's.
function worldAround(engine) {
  try {
    return realpathSync(
      execFileSync('git', ['-C', dirname(engine), 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: 'pipe' }).trim(),
    );
  } catch {
    return null;
  }
}

// Moves the modules a table names, those that stand at their old path still, and adds its rows to the table that is kept.
function moveModules(engine, table, kept) {
  const rows = [...readMoves(readFileSync(table, 'utf8'))].filter(([from]) => existsSync(join(engine, from)));
  for (const [from, to] of rows) {
    if (existsSync(join(engine, to))) throw new Error(`${from} cannot move: ${to} is there already`);
    mkdirSync(dirname(join(engine, to)), { recursive: true });
    execFileSync('git', ['-C', engine, 'mv', from, to]);
  }
  appendFileSync(kept, rows.map(([from, to]) => `${from} ${to}\n`).join(''));
  console.log(`moved-paths: ${rows.length} modules moved`);
}

// Lines grow and shrink with their paths: the files that were rewritten are laid out anew, as `make format` lays them.
function format(engine, tree, files) {
  const config = join(engine, '.prettierrc.yaml');
  if (!files.length || !existsSync(config)) return;
  const said = spawnSync(
    process.execPath,
    [
      join(import.meta.dirname, 'tool-once.mjs'),
      PRETTIER,
      '--config',
      config,
      '--write',
      '--ignore-unknown',
      '--log-level',
      'warn',
      ...files,
    ],
    {
      cwd: tree,
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  if (said.status !== 0) console.error('moved-paths: the rewritten files are not formatted: run make format');
}

function run(args) {
  const check = args.includes('--check'),
    table = args.includes('--move') ? args[args.indexOf('--move') + 1] : null,
    engine = OWN;
  if (table) moveModules(engine, table, join(engine, 'scripts/moved-modules.txt'));
  const { folders, moved, names } = modulesOf(engine),
    named = args.filter(arg => arg !== '--check' && arg !== '--move' && arg !== table).map(tree => realpathSync(resolve(tree))),
    trees = named.length ? named : [engine, worldAround(engine)].filter(Boolean);
  let changed = 0,
    without = 0;
  for (const tree of trees) {
    const isEngine = existsSync(join(tree, 'scripts/moved-paths.mjs')) && existsSync(join(tree, 'geometry/index.js'));
    const rewritten = [];
    for (const file of filesOf(tree)) {
      if (!READ.test(file) || LOCKS.test(file) || TABLE.test(file)) continue;
      const path = join(tree, file),
        text = readFileSync(path, 'utf8'),
        at = isEngine ? file : null,
        anew = side => {
          const { text: placed, lost } = withMovedPaths(side, { moved, at, folders });
          return { text: withMovedNames(placed, { names, at }), lost };
        },
        { text: out, lost } = anew(mergedAnew(tree, file, text, side => anew(side).text) ?? text);
      for (const gone of new Set(lost)) console.log(`no module ${gone}: ${relative(process.cwd(), path)}`);
      without += lost.length;
      if (out === text) continue;
      changed++;
      const left = conflictsIn(out) ? `, conflicts left: ${conflictsIn(out)}` : '';
      console.log(`${check ? 'old path' : 'rewritten'}: ${relative(process.cwd(), path)}${left}`);
      if (check) continue;
      writeFileSync(path, out);
      if (!left) rewritten.push(file);
    }
    format(engine, tree, rewritten);
  }
  console.log(
    `moved-paths: ${changed} files ${check ? 'name an old path' : 'rewritten'}, ${without} paths without a module, in ${trees.length} checkouts`,
  );
  if (check && changed) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) run(process.argv.slice(2));
