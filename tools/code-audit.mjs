/**
 * Audits of a whole repository, which a review of one change cannot see: code nobody uses, functions grown long, modules no test names.
 *
 *   node code-audit.mjs dead <repo> <folder>... [--not=app]        modules nobody imports, and exports named nowhere else
 *   node code-audit.mjs long <folder>... [--min=180]                the longest functions, longest first
 *   node code-audit.mjs untested <repo> [<folder>...] [--tests=test]  modules no test names, by folder
 *
 * `dead` reads every script and page of the repository and lists the modules under the given folders that no file references, then the
 * exports whose names appear in no other file. A name read through a namespace or a string is a false lead, so every line is a place to
 * read, not a verdict. `untested` counts a module as tested when a test names its path or one of its exports. Packages, libraries,
 * docs, hidden folders and what a build wrote are left out (NOT_READ, `--not`).
 * @module
 */
import { parse } from 'acorn';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Folders of these names are not read, wherever they lie; hidden ones neither. */
export const NOT_READ = Object.freeze(['node_modules', 'vendor', 'docs', 'build']);

const ENGINE_FOLDERS = ['geometry', 'rendering', 'motion', 'runtime', 'math'];

function walk(dir, match, left = [], files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (NOT_READ.includes(entry.name) || entry.name.startsWith('.') || left.includes(full)) continue;
    if (entry.isDirectory()) walk(full, match, left, files);
    else if (match.test(full)) files.push(full);
  }
  return files;
}

// The names a module exports, from `export function|const|let|class|var` and `export { a, b as c }`.
function exportedNames(source) {
  const names = new Set();
  for (const m of source.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|class|var)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop()
        .trim();
      if (name && name !== 'default') names.add(name);
    }
  }
  return names;
}

const wordOf = name => new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`);

/**
 * Finds the modules and exports nobody uses.
 *
 * @param {string} repo The repository: whoever uses them is looked for in all of it.
 * @param {string[]} folders Folders in it whose modules are judged.
 * @param {object} [options]
 * @param {string[]} [options.not=['app']] Folders of the repository that are not read: what a build wrote.
 * @returns {{ modules: string[], exports: { file: string, name: string }[] }} Paths in the repository.
 */
export function unusedCode(repo, folders, { not = ['app'] } = {}) {
  const files = walk(
    repo,
    /\.(m?js|cjs|html)$/,
    not.map(folder => path.join(repo, folder)),
  );
  const texts = files.map(file => [file, fs.readFileSync(file, 'utf8')]);
  const judged = files.filter(file => /\.m?js$/.test(file) && folders.some(folder => file.startsWith(path.join(repo, folder) + path.sep)));
  const found = { modules: [], exports: [] };
  for (const file of judged) {
    const base = path.basename(file);
    const stem = base.replace(/\.m?js$/, '');
    const quoted = [`/${base}'`, `/${base}"`, `/${base}\``, `'${stem}`, `/${stem}'`];
    if (!texts.some(([other, text]) => other !== file && quoted.some(q => text.includes(q)))) {
      found.modules.push(path.relative(repo, file));
      continue;
    }
    for (const name of exportedNames(fs.readFileSync(file, 'utf8'))) {
      const word = wordOf(name);
      if (!texts.some(([other, text]) => other !== file && word.test(text))) found.exports.push({ file: path.relative(repo, file), name });
    }
  }
  return found;
}

/**
 * Finds the functions of so many lines or more, each named by the declaration, variable, property or method it belongs to.
 *
 * @param {string[]} folders Where to look.
 * @param {number} [least=180] Lines.
 * @returns {{ lines: number, file: string, at: number, name: string }[]} The longest first; `at` is the line it begins on.
 */
export function longFunctions(folders, least = 180) {
  const found = [];
  for (const file of folders.flatMap(folder => walk(folder, /\.(m?js|cjs)$/))) {
    let tree;
    try {
      tree = parse(fs.readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    } catch {
      continue; // what cannot be read as a module (a worker's classic script, a template) is not audited
    }
    (function visit(node, name) {
      if (!node || typeof node.type !== 'string') return;
      if (node.type.includes('Function')) {
        const lines = node.loc.end.line - node.loc.start.line + 1;
        if (lines >= least) found.push({ lines, file, at: node.loc.start.line, name: node.id?.name || name || '(anonymous)' });
      }
      const keyed = node.type === 'Property' || node.type === 'MethodDefinition' ? node.key?.name : name,
        own = node.type === 'VariableDeclarator' ? node.id?.name : keyed;
      for (const child of Object.values(node))
        if (Array.isArray(child)) child.forEach(c => visit(c, own));
        else if (typeof child?.type === 'string') visit(child, own);
    })(tree);
  }
  return found.sort((a, b) => b.lines - a.lines);
}

/**
 * Finds the modules whose path and exports no test names.
 *
 * @param {string} repo The repository.
 * @param {string[]} [folders] Folders in it whose modules are judged; Roamwright's own when left out.
 * @param {string} [tests='test'] The folder of its tests.
 * @returns {{ total: number, missing: Map<string, { file: string, lines: number }[]> }} How many modules there are, and by folder those no
 *   test names, as paths in the folder.
 */
export function untestedModules(repo, folders = ENGINE_FOLDERS, tests = 'test') {
  const said = fs
    .readdirSync(path.join(repo, tests))
    .filter(file => /\.(m?js|cjs|html)$/.test(file))
    .map(file => fs.readFileSync(path.join(repo, tests, file), 'utf8'))
    .join('\n');
  const missing = new Map();
  let total = 0;
  for (const folder of folders.filter(name => fs.existsSync(path.join(repo, name)))) {
    const none = [];
    for (const file of fs.readdirSync(path.join(repo, folder), { recursive: true })) {
      if (!file.endsWith('.js') || path.basename(file).startsWith('index')) continue;
      total++;
      const source = fs.readFileSync(path.join(repo, folder, file), 'utf8');
      if (said.includes(`${folder}/${file}`) || [...exportedNames(source)].some(name => wordOf(name).test(said))) continue;
      none.push({ file, lines: source.split('\n').length });
    }
    if (none.length) missing.set(folder, none);
  }
  return { total, missing };
}

const REPORTS = {
  dead([repo, ...folders], { not }) {
    if (!folders.length) return null;
    const { modules, exports } = unusedCode(path.resolve(repo), folders, not && { not: not.split(',') });
    return [
      `modules nobody references: ${modules.length}`,
      ...modules.map(file => `  ${file}`),
      `exports named nowhere else: ${exports.length}`,
      ...exports.map(({ file, name }) => `  ${file}: ${name}`),
    ];
  },
  long(folders, { min }) {
    if (!folders.length) return null;
    const found = longFunctions(
      folders.map(folder => path.resolve(folder)),
      Number(min) || undefined,
    );
    return found.map(({ lines, file, at, name }) => `${lines} ${path.relative(process.cwd(), file)}:${at} ${name}`);
  },
  untested([repo, ...folders], { tests }) {
    if (!repo) return null;
    const { total, missing } = untestedModules(path.resolve(repo), folders.length ? folders : undefined, tests),
      count = [...missing.values()].flat().length;
    return [
      ...[...missing].map(([folder, files]) => `${folder}: ${files.map(({ file, lines }) => `${file} (${lines} lines)`).join(', ')}`),
      `modules no test names: ${count} of ${total}`,
    ];
  },
};

function main([command, ...rest]) {
  const flags = Object.fromEntries(rest.filter(word => word.startsWith('--')).map(word => word.slice(2).split('='))),
    said = REPORTS[command]?.(
      rest.filter(word => !word.startsWith('--')),
      flags,
    );
  if (said) return said.forEach(line => console.log(line));
  console.error('usage: code-audit.mjs dead <repo> <folder>... [--not=app] | long <folder>... [--min=180] | untested <repo> [<folder>...]');
  process.exitCode = 2;
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main(process.argv.slice(2));
