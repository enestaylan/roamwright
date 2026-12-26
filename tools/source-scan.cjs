/**
 * Reads the source of a module as text, for a tool that asks what it imports and what it calls and must not wait for a parser: thousands of
 * files are read at every run. Patterns are looked for in code whose comments and texts are blanked out, at the places they have in the code.
 * @module
 */
'use strict';

const JS = /\.(js|mjs)$/;
const STATIC_IMPORT = /(?:^|[^\w$])(?:import|export)\s[^;'"`]*?from\s*['"](\.[^'"]+)['"]|(?:^|[^\w$])import\s*['"](\.[^'"]+)['"]/g;
const IMPORT_CLAUSE = /(?:^|[^\w$])import\s+([\w$]+)?\s*,?\s*(?:\{([^}]*)\}|\*\s*as\s+([\w$]+))?\s*[^'";]*?from\s*['"](\.[^'"]+)['"]/g;
const DYNAMIC_IMPORT = /\bimport\s*\(\s*['"`](\.[^'"`]+)['"`]\s*\)/g;
const SCRIPT_URL = /\bnew\s+URL\s*\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g;
const FOR = /\bfor\s*(?:await\s*)?\(/g;
const ONLY_FOR = /\bif\s*\(\s*[\w$.]+\s*===\s*['"](\w+)['"]\s*\)\s*$/;
// What may stand before a regular expression's opening slash: where a value is expected, so a slash begins a pattern.
const BEFORE_PATTERN = /^$|[[({,;=:?!&|+\-*%~^<>]$|^(?:return|typeof|case|in|of|do|else|yield|await)$/;

/** The index just past the literal opening at `code[start]` (a quote), past whatever is escaped inside it. */
function pastLiteral(code, start) {
  const quote = code[start];
  let end = start + 1;
  for (; end < code.length && code[end] !== quote && (quote === '`' || code[end] !== '\n'); end++) if (code[end] === '\\') end++;
  return end + 1;
}

// Last non-whitespace word or punctuation character in `parts` (identical to `out.trimEnd().match(/[\w$]+$|.$/)?.[0] ?? ''` in O(1)).
function tailToken(parts) {
  let last = parts.length - 1,
    i = -1;
  while (last >= 0) {
    const s = parts[last];
    for (let j = s.length - 1; j >= 0; j--) {
      const ch = s.charCodeAt(j);
      if (ch !== 32 && ch !== 9 && ch !== 10 && ch !== 13 && ch !== 12 && ch !== 11 && ch !== 160) {
        i = j;
        break;
      }
    }
    if (i >= 0) break;
    last--;
  }
  if (last < 0) return '';
  const isWord = c => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
  const s = parts[last];
  if (!isWord(s.charCodeAt(i))) return s[i];
  let word = '';
  for (;;) {
    let start = i;
    while (start > 0 && isWord(parts[last].charCodeAt(start - 1))) start--;
    word = parts[last].slice(start, i + 1) + word;
    if (start > 0 || last === 0) return word;
    last--;
    i = parts[last].length - 1;
    if (i < 0 || !isWord(parts[last].charCodeAt(i))) return word;
  }
}

/**
 * `code` with its comments, regular expressions and, when `strings`, its literals too, replaced by blanks of the same
 * length: a pattern then reads only what is left, at the indexes it has in `code`.
 */
function blank(code, strings) {
  if (!strings && !code.includes('//') && !code.includes('/*')) return code;
  const parts = [];
  let from = 0;
  const flush = until => {
    if (until > from) parts.push(code.slice(from, until));
  };
  for (let i = 0; i < code.length; i++) {
    const mark = code[i];
    if (mark === '/' && code[i + 1] === '/') {
      flush(i);
      const nl = code.indexOf('\n', i);
      const end = nl === -1 ? code.length : nl;
      parts.push(' '.repeat(end - i));
      from = end;
      i = end - 1;
    } else if (mark === '/' && code[i + 1] === '*') {
      flush(i);
      const close = code.indexOf('*/', i);
      const end = close === -1 ? code.length : close + 2;
      parts.push(' '.repeat(end - i));
      from = end;
      i = end - 1;
    } else if (mark === '/') {
      flush(i);
      from = i;
      if (BEFORE_PATTERN.test(tailToken(parts))) {
        // A regular expression: neither a comment nor a division, whatever quotes or slashes it holds.
        let end = i + 1,
          set = false;
        for (; end < code.length && (set || code[end] !== '/'); end++) {
          if (code[end] === '\\') end++;
          else if (code[end] === '[') set = true;
          else if (code[end] === ']') set = false;
        }
        const after = Math.min(code.length, end + 1);
        parts.push(strings ? ' '.repeat(after - i) : code.slice(i, after));
        from = after;
        i = end;
      }
    } else if (mark === "'" || mark === '"' || mark === '`') {
      const end = pastLiteral(code, i);
      if (strings) {
        flush(i);
        parts.push(' '.repeat(end - i));
        from = end;
      }
      i = end - 1;
    }
  }
  flush(code.length);
  return parts.length === 1 ? parts[0] : parts.join('');
}

/** The index of the parenthesis closing the one at `open` in blanked code; -1 when none closes it. */
function closeParen(code, open) {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    if (code[i] === '(') depth++;
    else if (code[i] === ')' && --depth === 0) return i;
  }
  return -1;
}

/** The condition of the `if (x === 'word') {` a place in the code stands in, innermost brace only: its word, or null. */
function onlyFor(code, names, at) {
  for (let i = at, depth = 0; i >= 0; i--) {
    if (names[i] === '}') depth++;
    else if (names[i] === '{' && !depth--) return ONLY_FOR.exec(code.slice(Math.max(0, i - 160), i))?.[1] ?? null;
  }
  return null;
}

/** The head of the `for (...)` whose body holds a place in blanked code, as [start, end]; null when none does. */
function loopAround(names, at) {
  for (const m of [...names.slice(0, at).matchAll(FOR)].reverse()) {
    const open = m.index + m[0].length - 1,
      close = closeParen(names, open);
    if (close === -1 || close > at) continue;
    const braced = /^\s*\{/.test(names.slice(close + 1, at));
    let depth = 0,
      over = false;
    for (let i = close + 1; i < at && !over; i++) {
      if ('([{'.includes(names[i])) depth++;
      else if (')]}'.includes(names[i])) over = --depth < 0 || (braced && !depth);
      else over = !braced && !depth && names[i] === ';';
    }
    if (!over) return [open, close];
  }
  return null;
}

const inside = (code, re, pick) => {
  const out = [];
  for (const m of code.matchAll(re)) out.push(pick(m));
  return out;
};

/**
 * The arguments of a call, as written between its parentheses in blanked code: each with the offset it starts at.
 * @param {string} body Blanked text between a call's parentheses, of which nothing is left but brackets and identifiers.
 * @returns {Array<[string, number]>}
 */
function argumentsOf(body) {
  const args = [];
  let depth = 0,
    start = 0;
  for (let i = 0; i <= body.length; i++) {
    const c = body[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if ((c === ',' && !depth) || i === body.length) {
      args.push([body.slice(start, i), start]);
      start = i + 1;
    }
  }
  return args;
}

module.exports = { DYNAMIC_IMPORT, JS, SCRIPT_URL, STATIC_IMPORT, argumentsOf, blank, closeParen, inside, loopAround, onlyFor };
