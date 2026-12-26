// Which files of a change say something else to the machine: a module that differs from the base in its comments, its spacing or
// the names it uses inside itself alone draws the same picture, so a check that looks at the picture can leave it out.
//
//   printf '%s\n' <file>... | node same-code.cjs <tree> <base commit>      # prints the files whose code differs
//
// A module is read as esbuild (the world's own) writes it with no spacing, its own names numbered in the order they appear (what it
// exports and the keys of its objects keep theirs), a package.json without what only a release or a tool reads in it. What cannot be
// read, any other file, and one that is new or gone, counts. Git is asked through git-answers.cjs.
'use strict';
const { spawnSync } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { askGit } = require('./git-answers.cjs');
const { withInput } = require('./with-input.cjs');

const MODULE = /\.[cm]?js$/;
const READ = /\.[cm]?js$|^package\.json$/;
// what a release or the tools of a package say of it, and what a library is built and tested with: no world reads them
const UNREAD = ['version', 'description', 'keywords', 'scripts', 'files'];
const SHADER_MARK = /\/\* glsl \*\//g; // the build compacts the template after this one, so it is code

const PACKED = { minifyWhitespace: true, legalComments: 'none', charset: 'utf8' };
// the words of a node that others read (a property, an export), so no names of the module's own
const FIXED_WORDS = {
  MemberExpression: 'property',
  Property: 'key',
  MethodDefinition: 'key',
  PropertyDefinition: 'key',
  ImportSpecifier: 'imported',
  ExportSpecifier: 'exported',
  ExportAllDeclaration: 'exported',
};

/** Hands `name` each identifier that the pattern `pattern` (a parameter, the left side of a declaration) binds. */
function eachBound(pattern, name) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') name(pattern);
  else if (pattern.type === 'AssignmentPattern') eachBound(pattern.left, name);
  else if (pattern.type === 'RestElement') eachBound(pattern.argument, name);
  else if (pattern.type === 'ArrayPattern') for (const element of pattern.elements) eachBound(element, name);
  else if (pattern.type === 'ObjectPattern') for (const property of pattern.properties) eachBound(property.value ?? property, name);
}

/**
 * Writes each of a module's own names as `$` and its number, in the order they appear.
 *
 * @param {string} code The module, as esbuild writes it with short names: those never meet a global's, but which letters each gets
 *   hangs on how often the module's full names used them.
 * @returns {string} The same module with the numbers for names.
 */
function numbered(code) {
  const { parse } = require('acorn');
  const numbers = new Map(), // of the module's own names; null until the name is met in the text
    met = []; // each identifier that is a name: { at, name, before, after }, the last two what a shorthand leaves unsaid
  const own = pattern => eachBound(pattern, ({ name }) => numbers.set(name, null));
  const walk = (node, unsaid) => {
    if (node.type === 'Identifier') met.push({ at: node.start, name: node.name, ...unsaid });
    if (/^(VariableDeclarator|Function|Class)/.test(node.type)) own(node.id);
    else if (node.type === 'CatchClause') own(node.param);
    else if (node.type.startsWith('Import')) own(node.local);
    node.params?.forEach(own);
    const fixed = node.computed ? undefined : FIXED_WORDS[node.type],
      word = fixed && node[fixed]?.name;
    for (const [key, held] of Object.entries(node)) {
      if (key === fixed) continue;
      let said = node.type === 'AssignmentPattern' && key === 'left' ? unsaid : undefined;
      if (node.type === 'Property' && node.shorthand) said = { before: `${word}:` };
      else if (word && held?.start === node[fixed].start && node.type === 'ImportSpecifier') said = { before: `${word} as ` };
      else if (word && held?.start === node[fixed].start && node.type === 'ExportSpecifier') said = { after: ` as ${word}` };
      for (const child of [held].flat()) if (child?.type) walk(child, said);
    }
  };
  walk(parse(code, { sourceType: 'module', ecmaVersion: 'latest' }));
  met.sort((a, b) => a.at - b.at);
  let text = '',
    last = 0,
    count = 0;
  for (const { at, name, before = '', after = '' } of met) {
    if (!numbers.has(name)) continue;
    if (numbers.get(name) === null) numbers.set(name, `$${count++}`);
    text += code.slice(last, at) + before + numbers.get(name) + after;
    last = at + name.length;
  }
  return text + code.slice(last);
}

/**
 * Leaves out of a change the files that say the same to the machine as before.
 *
 * @param {string} tree The checkout.
 * @param {string} base The commit it is compared with.
 * @param {string[]} files The changed files, as paths in `tree`.
 * @returns {string[]} Those whose code differs; all of them when that cannot be told.
 */
function changedCode(tree, base, files) {
  if (!files.some(file => READ.test(file))) return files;
  const asked = withInput(files.join('\n'), stdin =>
    spawnSync(process.execPath, [__filename, tree, base], { stdio: [stdin, 'pipe', 'inherit'], encoding: 'utf8', maxBuffer: 1 << 26 }),
  );
  return asked.status === 0 ? asked.stdout.split('\n').filter(Boolean) : files;
}

/** What a package.json says to a world: all but what only a release or a tool reads in it. */
function readOfPackage(text) {
  const all = JSON.parse(text);
  for (const key of [...UNREAD, ...(all.peerDependencies ? ['devDependencies'] : [])]) delete all[key];
  return [JSON.stringify(all)];
}

/** What the module `code` says to the machine. */
async function readOfModule(code) {
  const { transform } = require('esbuild'),
    packed = await transform(code, { ...PACKED, minifyIdentifiers: true, format: 'esm' }).catch(() => null);
  return [packed ? numbered(packed.code) : (await transform(code, PACKED)).code, code.match(SHADER_MARK)?.length];
}

/**
 * Tells whether two texts of a file say the same to the machine.
 *
 * @param {string} file Its path: a module, or a package.json.
 * @param {string} was Its text before.
 * @param {string} now Its text now.
 * @returns {Promise<boolean>} False too when one of them cannot be read.
 */
async function isSameCode(file, was, now) {
  const read = MODULE.test(file) ? readOfModule : async text => readOfPackage(text);
  const [old, next] = await Promise.all([was, now].map(read)).catch(() => [['old'], ['now']]);
  return old.join('\n') === next.join('\n');
}

async function main([tree, base]) {
  const files = readFileSync(0, 'utf8').split('\n').filter(Boolean),
    modules = files.filter(file => READ.test(file) && existsSync(path.join(tree, file)));
  const same = new Set();
  const held = askGit(tree, ['cat-file', '--batch'], modules.map(file => `${base}:${file}\n`).join(''));
  let at = 0;
  const compared = modules.map(async file => {
    const end = held.indexOf('\n', at),
      size = Number(/ blob (\d+)$/.exec(held.toString('utf8', at, end))?.[1] ?? NaN);
    const was = held.toString('utf8', end + 1, end + 1 + (size || 0));
    at = end + 1 + (Number.isNaN(size) ? 0 : size + 1);
    if (Number.isNaN(size)) return;
    if (await isSameCode(file, was, readFileSync(path.join(tree, file), 'utf8'))) same.add(file);
  });
  await Promise.all(compared);
  for (const file of files) if (!same.has(file)) console.log(file);
}

module.exports = { changedCode, isSameCode, numbered };
if (require.main === module) main(process.argv.slice(2));
