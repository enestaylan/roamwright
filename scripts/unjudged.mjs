// Run a formatter or linter on the files whose content it has not passed yet. The list of passed contents is one file for all
// of a repository's git worktrees (it lies in the main checkout), so a fresh worktree judges only what differs in it. A
// tool's own cache holds absolute paths and file dates, and is worth nothing in another folder.
//
//   node scripts/unjudged.mjs --passed <file> --as <name> --only <endings> [--with <file>]... [--in <path>]... -- <command> [argument]...
//
//   --passed  the list, relative to the main checkout's root
//   --as      the judge: the tool and its version
//   --only    the endings of the files to judge, as "js,mjs,cjs"; "." among them stands for files without an ending
//   --with    a file that decides the verdict beside the judged file's content (the tool's settings); one that lacks counts as empty
//   --in      a file or folder to look in (default: the whole repository)
//
// The files are appended to the command. A file joins the list when the command ends well, prints nothing and leaves the
// file as it was. Folders that .gitignore or .prettierignore name by a line "name/" are not looked into; the command itself
// decides on every other ignored file.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The most contents the list holds before the oldest go. */
const KEPT = 40000;
/** The most files one command is given. */
const AT_ONCE = 4000;

const read = file => (existsSync(file) ? readFileSync(file) : '');

/**
 * The main checkout of a git worktree, read from the worktree's .git file without running git.
 *
 * @param {string} root The worktree's absolute path.
 * @returns {string} The main checkout's absolute path, or `root` itself when it is no worktree.
 */
export function mainCheckout(root) {
  const link = join(root, '.git');
  if (!existsSync(link) || !statSync(link).isFile()) return root;
  const [, main] = /^gitdir: (.+)\/\.git\/worktrees\/[^/]+\s*$/.exec(readFileSync(link, 'utf8')) ?? [];
  return main && existsSync(main) ? main : root;
}

/**
 * The files to judge, without links and without the folders that the ignore files name.
 *
 * @param {string} root The repository's absolute path.
 * @param {string[]} places Files and folders to look in, relative to `root`.
 * @param {Set<string>} endings The endings asked for, without the dot; "." stands for files without an ending.
 * @returns {string[]} The paths, relative to `root` and in order.
 */
export function filesIn(root, places, endings) {
  const lines = ['.gitignore', '.prettierignore'].flatMap(name => String(read(join(root, name))).split('\n'));
  const folders = lines.map(line => line.trim()).filter(line => /^[^#!*?[]+\/$/.test(line));
  const everywhere = new Set(['.git', 'node_modules']);
  const here = new Set();
  for (const folder of folders) {
    const name = folder.replace(/^\/|\/$/g, '');
    (folder.startsWith('/') || name.includes('/') ? here : everywhere).add(name);
  }
  const found = [];
  const judged = name => endings.has(extname(name).slice(1) || '.');
  const walk = place => {
    for (const entry of readdirSync(join(root, place), { withFileTypes: true })) {
      const at = place === '.' ? entry.name : `${place}/${entry.name}`;
      if (everywhere.has(entry.name) || here.has(at)) continue;
      if (entry.isDirectory()) {
        walk(at);
      } else if (entry.isFile() && judged(entry.name)) found.push(at);
    }
  };
  for (const place of places) {
    if (statSync(join(root, place)).isDirectory()) walk(place.replace(/\/$/, ''));
    else found.push(place);
  }
  return [...new Set(found)].sort();
}

/**
 * Runs a judge on the files whose content it has not passed, and adds what it passes to the list.
 *
 * @param {object} asked
 * @param {string} asked.root The repository's absolute path.
 * @param {string} asked.passed The list of passed contents, relative to the main checkout.
 * @param {string} asked.as The judge's name and version.
 * @param {Set<string>} asked.only The endings of the files it judges, without the dot.
 * @param {string[]} asked.settings Files that decide the verdict beside the judged content.
 * @param {string[]} asked.places Files and folders to look in, relative to `root`.
 * @param {string[]} asked.command The judge's command, which the files are appended to.
 * @returns {number} The judge's exit code; 0 when nothing was left for it.
 */
export function judge({ root, passed, as, only, settings, places, command }) {
  const list = join(mainCheckout(root), passed);
  const salt = createHash('sha256').update(as);
  for (const file of settings) salt.update(`\0${basename(file)}\0`).update(read(resolve(root, file)));
  const by = salt.digest();
  const keyOf = file =>
    createHash('sha256')
      .update(by)
      .update(`${file}\0`)
      .update(readFileSync(join(root, file)))
      .digest('hex')
      .slice(0, 32);
  const lines = String(read(list)).split('\n');
  const known = new Set(lines);
  const left = filesIn(root, places, only)
    .map(file => ({ file, key: keyOf(file) }))
    .filter(({ key }) => !known.has(key));
  let code = 0;
  for (let first = 0; first < left.length; first += AT_ONCE) {
    const part = left.slice(first, first + AT_ONCE);
    const [name, ...args] = command;
    const ran = spawnSync(name, [...args, ...part.map(({ file }) => file)], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (ran.error) throw ran.error;
    process.stdout.write(ran.stdout);
    process.stderr.write(ran.stderr);
    if (ran.status !== 0) code = ran.status || 1;
    else if (!ran.stdout && !ran.stderr) {
      const news = part.filter(({ file, key }) => keyOf(file) === key).map(({ key }) => key);
      mkdirSync(dirname(list), { recursive: true });
      if (news.length) appendFileSync(list, `\n${news.join('\n')}\n`);
    }
  }
  if (lines.length > KEPT) {
    const kept = String(read(list)).split('\n');
    writeFileSync(
      `${list}.${process.pid}`,
      `${kept
        .filter(line => /^[0-9a-f]{32}$/.test(line))
        .slice(-KEPT / 2)
        .join('\n')}\n`,
    );
    renameSync(`${list}.${process.pid}`, list);
  }
  return code;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const cut = args.indexOf('--');
  const given = { passed: [], as: [], only: [], with: [], in: [] };
  for (let at = 0; at < cut; at += 2) given[args[at].slice(2)].push(args[at + 1]);
  process.exitCode = judge({
    root: process.cwd(),
    passed: given.passed[0],
    as: given.as[0],
    only: new Set(given.only[0].split(',')),
    settings: given.with,
    places: given.in.length ? given.in : ['.'],
    command: args.slice(cut + 1),
  });
}
