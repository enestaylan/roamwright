/**
 * What `moved-paths.mjs` does for a name that went to another module while its old one stayed: every import, link and passed-on export
 * takes it from where it is made now. The table is moved-names.txt beside this script.
 * @module
 */
import { posix } from 'node:path';

const PACKAGE = 'roamwright/';
const LIST = String.raw`\{([^{}]*)\}`;
const PATH = String.raw`(['"])([^'"\n]+\.js)\3`;
// `import { a, b as c } from '...'`, and the same of an export
const STATIC = new RegExp(String.raw`\b(import|export)\s*${LIST}\s*from\s*${PATH};?`, 'g');
// `const { a, b: c } = await import('...')`
const LAZY = new RegExp(String.raw`\b(const|let)\s*${LIST}\s*=\s*await import\(\s*${PATH}\s*\);?`, 'g');
const LINK = /((?:geometry|math|motion|rendering|runtime)(?:\/[a-z0-9-]+)+)!(\w+)/g;

/**
 * The table as a map.
 *
 * @param {string} text A row for each two modules: the old one, the new one, and the names that went. Lines that begin with `#` are words for
 *   the reader.
 * @returns {Map<string, Map<string, string>>} By the old module, the new one of each name.
 */
export function readNames(text) {
  const names = new Map();
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [from, to, ...went] = line.trim().split(/\s+/);
    if (!names.has(from)) names.set(from, new Map());
    for (const name of went) names.get(from).set(name, to);
  }
  return names;
}

/**
 * One file's text with every moved name taken from its new module.
 *
 * @param {string} text
 * @param {object} options
 * @param {Map<string, Map<string, string>>} options.names The table ({@link readNames}).
 * @param {string | null} [options.at=null] The file's own path from the engine's root, for a file of the engine: its relative paths are read
 *   from there. A module does not import from itself, so a name that came to it is left to its reader.
 * @returns {string}
 */
export function withMovedNames(text, { names, at = null }) {
  const placeOf = (module, name) => {
    let from = module; // a name may have gone more than once
    for (let step = 0; step < 9 && names.get(from)?.has(name); step++) from = names.get(from).get(name);
    return from;
  };
  const parted = (whole, { list, path, inner, indent, write }) => {
    const module = path.startsWith(PACKAGE)
      ? path.slice(PACKAGE.length)
      : at !== null && path.startsWith('.')
        ? posix.join(posix.dirname(at), path)
        : null;
    if (module === null || !names.has(module) || list.includes('//') || list.includes('/*')) return whole;
    const by = new Map();
    for (const each of list.split(',').map(word => word.trim())) {
      if (!each) continue;
      const to = placeOf(module, each.split(inner)[0].trim());
      by.set(to, [...(by.get(to) ?? []), each]);
    }
    if (by.size === 1 && by.has(module)) return whole;
    if (by.has(at)) return whole;
    return [...by]
      .map(([to, went]) => {
        const way = posix.relative(posix.dirname(at ?? ''), to);
        return write(went.join(', '), path.startsWith(PACKAGE) ? PACKAGE + to : way.startsWith('.') ? way : `./${way}`);
      })
      .join(`\n${indent}`);
  };
  // what the line it stands on begins with, so that a page's script keeps its shape
  const indentAt = (whole, place) => whole.slice(whole.lastIndexOf('\n', place - 1) + 1, place).match(/^[ \t]*/)[0];
  return text
    .replace(STATIC, (whole, word, list, quote, path, place, all) =>
      parted(whole, {
        list,
        path,
        inner: /\s+as\s+/,
        indent: indentAt(all, place),
        write: (went, way) => `${word} { ${went} } from ${quote}${way}${quote};`,
      }),
    )
    .replace(LAZY, (whole, word, list, quote, path, place, all) =>
      parted(whole, {
        list,
        path,
        inner: ':',
        indent: indentAt(all, place),
        write: (went, way) => `${word} { ${went} } = await import(${quote}${way}${quote});`,
      }),
    )
    .replace(LINK, (whole, module, name) => `${placeOf(`${module}.js`, name).slice(0, -'.js'.length)}!${name}`);
}
