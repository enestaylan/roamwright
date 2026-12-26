/**
 * The texts of scripts, by a real parse: what stands in strings and templates, and what stands in comments, each with its line. For a
 * check of what a page says: its spelling, its language, words that must not stand in it.
 *
 *   printf '%s\n' src/a.js src/b.js | node script-texts.mjs    # one line of JSON a file: { path, strings, notes }
 *
 * Strings joined with + are one text, and so is a template; whatever is only known when the page runs stands in it as UNKNOWN.
 * Comments on lines one after another are one text.
 * @module
 */
import { parse } from 'acorn';
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** A word of no language, in the place of a value. */
export const UNKNOWN = ' unknownvalue ';

const isText = node =>
  (node.type === 'Literal' && typeof node.value === 'string') ||
  node.type === 'TemplateLiteral' ||
  (node.type === 'BinaryExpression' && node.operator === '+' && (isText(node.left) || isText(node.right)));

// The words of a text, with the expressions inside it handed on to be searched for texts of their own.
function wordsOf(node, inner) {
  if (!isText(node)) {
    inner.push(node);
    return UNKNOWN;
  }
  if (node.type === 'Literal') return node.value;
  if (node.type === 'BinaryExpression') return wordsOf(node.left, inner) + wordsOf(node.right, inner);
  inner.push(...node.expressions);
  return node.quasis.map(q => q.value.cooked ?? q.value.raw).join(UNKNOWN);
}

/**
 * Every text of a script: `strings` and `notes`, lists of [line, text].
 *
 * @param {string} source the script
 * @param {'module' | 'script'} [sourceType='module'] how it is loaded
 * @returns {{ strings: [number, string][], notes: [number, string][] }} each text with the line it begins on, in the file's order
 */
export function textsOf(source, sourceType = 'module') {
  const strings = [],
    comments = [];
  const tree = parse(source, {
    ecmaVersion: 'latest',
    sourceType,
    locations: true,
    allowHashBang: true,
    allowReturnOutsideFunction: true,
    onComment: (block, text, start, end, from, to) => {
      comments.push([from.line, to.line, block ? text.replace(/^\s*\*/gm, ' ') : text]);
    },
  });
  const waiting = [tree];
  while (waiting.length) {
    const node = waiting.pop();
    if (isText(node)) {
      strings.push([node.loc.start.line, wordsOf(node, waiting)]);
      continue;
    }
    for (const value of Object.values(node))
      for (const child of Array.isArray(value) ? value : [value]) if (typeof child?.type === 'string') waiting.push(child);
  }
  const notes = [];
  let end = -1;
  for (const [from, to, text] of comments) {
    if (from <= end + 1) notes.at(-1)[1] += ` ${text}`;
    else notes.push([from, text]);
    end = to;
  }
  return { strings: strings.sort((a, b) => a[0] - b[0]), notes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href)
  for (const path of readFileSync(0, 'utf8').split('\n').filter(Boolean))
    console.log(JSON.stringify({ path, ...textsOf(readFileSync(path, 'utf8'), path.endsWith('.cjs') ? 'script' : 'module') }));
