/**
 * What makes one module readable, judged from its text: it says what it is for, its exports are documented, its names are
 * words, and its calls are not long rows of values. {@link judgeModule} gives every place where a module falls short;
 * `readable.mjs` runs it over a tree of modules and keeps the count of each file.
 * @module
 */

/** The rules, each with what to do where a module breaks it. The keys are the names the kept counts are written under. */
export const RULES = Object.freeze({
  purpose: 'open the module with a comment of its own that says what the module is for',
  comments: 'write above the export what it is for and what it gives (more than its name in other words)',
  parameters: 'describe every parameter and option (units, and its default as `[name=default]`) and what is returned',
  'short-names': 'give a name of one or two letters that lives longer than a few lines a word that says what it holds',
  shorthand: 'spell the word out in an exported name or option, or say in its comment what it stands for',
  'long-calls': 'take one options object in place of more than five parameters',
});

/** The most lines a name of one or two letters may live, from where it is made to where it is last read. */
export const SHORT_NAME_LINES = 10;

/** The most parameters an exported function takes in a row. */
export const MOST_PARAMETERS = 5;

/** The fewest words a comment holds beyond those of the name it stands above, small words left out. */
export const FEWEST_WORDS = 2;

/**
 * Short forms every reader of a worldbuilding engine is taken to know, each with its meaning. A name may use them without
 * explaining them. A world adds its own to the check's `knownWords`.
 */
export const KNOWN_WORDS = Object.freeze({
  ao: 'ambient occlusion, the shade in corners',
  api: 'application programming interface',
  bvh: 'bounding volume hierarchy, boxes in boxes that a ray is tested against',
  css: 'cascading style sheets',
  dom: 'document object model, the page',
  dt: 'seconds since the last step',
  fbm: 'fractal noise: octaves of noise summed',
  fov: 'field of view',
  fps: 'frames per second',
  gl: 'the WebGL context',
  glsl: 'the shader language of WebGL',
  gpu: 'graphics processor',
  hdr: 'high dynamic range',
  hsl: 'hue, saturation, lightness',
  html: 'the page’s markup',
  id: 'identifier',
  js: 'JavaScript',
  lod: 'level of detail',
  max: 'maximum',
  min: 'minimum',
  ms: 'milliseconds',
  png: 'a picture file',
  px: 'pixels',
  rect: 'rectangle',
  rgb: 'red, green, blue',
  rgba: 'red, green, blue, alpha',
  rng: 'random number generator: a function that gives the next number from 0 to 1',
  srgb: 'the standard colour space of screens',
  svg: 'scalable vector graphics',
  tsl: 'the shading language of Three.js',
  ui: 'user interface',
  url: 'address of a page',
  uv: 'texture coordinates',
  yaml: 'the configuration format',
});

// Words of two letters or without a vowel that are plain English.
const PLAIN_SHORT_WORDS = new Set('a an as at be by do go he if in is it me my no of off on or ok so to up us we nth'.split(' '));
// Shortened words that do hold a vowel, so that nothing but a list can tell them.
const SHORTENED = new Set(
  (
    'abs acc addr amp anim arr attr aux avg bbox bg bldg buf calc cb cfg cmd cnt col coef coeff conf coord ctx cur decl def del dest ' +
    'diff dir dist div doc el elem elev env err esc eval exp expr ext fac fg fmt fn frac freq func gen geo geom grad grp hi hor idx ' +
    'img inc inf init inst int inv iter lat len lib lin lo loc lum mag mat misc msg mul norm num obj ofs op opt opts orig ori param ' +
    'params perp pos prev prob proc prog proj ptr qty quat rad rand rec ref refl rel req res resp ret rot sat sec sel seq sig sim ' +
    'spec src std sym sys temp tex tmp tol tot tri val var vec vel vert vis vol'
  ).split(' '),
);

// Coordinates, counters and small steps, which stay as they are in maths: x, u, i, dx, x0, nx.
const MATHS_NAME = /^(?:[xyzuvtijkn_$]|d[xyzuvt]|[xyzuvt][0-9]|[a-z][xyz]|_[a-z])$/;

const isLongEnough = name =>
  name.length > 2 || MATHS_NAME.test(name) || PLAIN_SHORT_WORDS.has(name.toLowerCase()) || name.toLowerCase() in KNOWN_WORDS;

const STOP_WORDS = new Set(
  'a an and are as at be by for from in into is it its of on one or that the their this to with which what when each given'.split(' '),
);

const wordsOfName = name =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

const wordsOfText = text => text.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) ?? [];

// The words a comment adds to a name: not its small words, and not the name's own words in another form.
function wordsBeyond(name, text) {
  const own = wordsOfName(name).filter(part => part.length > 2);
  const said = wordsOfText(text.replace(/@(?:module|param|returns?|type|see)\b(?:\s*\{[^}]*\})?/g, ' '));
  return new Set(said.filter(word => !STOP_WORDS.has(word) && !own.some(part => word.startsWith(part.slice(0, 5)))));
}

// The words of a name that a stranger cannot read: shortened, one or two letters, or without a vowel.
function shortWords(name, knownWords) {
  return wordsOfName(name).filter(
    word =>
      !(word in knownWords) &&
      !PLAIN_SHORT_WORDS.has(word) &&
      !MATHS_NAME.test(word) &&
      (word.length <= 2 || SHORTENED.has(word) || !/[aeiouy]/.test(word)),
  );
}

// Whether a comment spells a short word out: by a longer word its letters stand in, in order, or by the first letters of
// words in a row.
function spellsOut(short, text) {
  const words = wordsOfText(text);
  const letters = new RegExp(`^${[...short].join('.*')}`);
  if (words.some(word => word.length > short.length + 1 && letters.test(word))) return true;
  const initials = words.map(word => word[0]).join('');
  return initials.includes(short);
}

const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
const isFunction = node => FUNCTION_TYPES.has(node?.type);

// Every name a pattern binds, as its Identifier nodes.
function* boundNames(pattern) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') yield pattern;
  else if (pattern.type === 'AssignmentPattern') yield* boundNames(pattern.left);
  else if (pattern.type === 'RestElement') yield* boundNames(pattern.argument);
  else if (pattern.type === 'ArrayPattern') for (const item of pattern.elements) yield* boundNames(item);
  else if (pattern.type === 'ObjectPattern') for (const item of pattern.properties) yield* boundNames(item.value ?? item);
}

// The parts of a parameter a caller has to know: `{ name, path, fallback }`, the options of an object one by one.
function describedParts(parameter) {
  const plain = parameter.type === 'AssignmentPattern' ? parameter.left : parameter;
  const fallback = parameter.type === 'AssignmentPattern' ? parameter.right : null;
  if (plain.type === 'Identifier') return [{ name: plain.name, fallback }];
  if (plain.type === 'RestElement') return [...boundNames(plain)].map(({ name }) => ({ name, fallback: null }));
  if (plain.type !== 'ObjectPattern') return [];
  const parts = [];
  for (const item of plain.properties) {
    if (item.type !== 'Property' || item.computed) continue;
    parts.push({
      name: item.key.name ?? String(item.key.value),
      fallback: item.value.type === 'AssignmentPattern' ? item.value.right : null,
      option: true,
    });
  }
  return parts;
}

// Whether a function hands something back: its own `return` with a value, or an arrow that is an expression of worth.
function givesValue(node) {
  if (node.async || node.generator) return true;
  if (node.body.type !== 'BlockStatement') {
    return !['AssignmentExpression', 'CallExpression', 'UpdateExpression', 'UnaryExpression', 'AwaitExpression'].includes(node.body.type);
  }
  const look = part => {
    if (!part?.type || isFunction(part) || part.type === 'ClassDeclaration' || part.type === 'ClassExpression') return false;
    if (part.type === 'ReturnStatement') return part.argument !== null;
    return Object.values(part).some(child => (Array.isArray(child) ? child.some(look) : look(child)));
  };
  return look(node.body);
}

const RETURNS_SAID =
  /@returns?\b|\b(?:returns?|gives?|answers?|makes?|builds?|creates?|computes?|reads?|finds?|samples?|whether|or null)\b/i;

const plainNumber = text => (/^-?[\d._]+(?:e-?\d+)?$/i.test(text) ? Number(text.replaceAll('_', '')) : NaN);
const plainText = text => text.replace(/["'`\s*\\]/g, '');
const sameDefault = (said, held) => plainText(said) === plainText(held) || plainNumber(said) === plainNumber(held);

// The end of the bracketed part that opens at `start`, past its closing bracket; brackets in quotes count for nothing.
function closingAfter(text, start, open, close) {
  let depth = 0,
    quote = '';
  for (let i = start; i < text.length; i++) {
    const letter = text[i];
    if (quote) {
      if (letter === quote) quote = '';
    } else if (letter === "'" || letter === '"' || letter === '`') quote = letter;
    else if (letter === open) depth++;
    else if (letter === close && --depth === 0) return i + 1;
  }
  return text.length;
}

// The `@param` tags of a comment: `named` holds the last part of each name (`options.size` is `size`) with its default, if one is
// written, and `types` the type of each parameter in its order.
function parameterTags(comment) {
  const named = new Map(),
    types = [];
  for (const { index, 0: tag } of comment.matchAll(/@param\s+/g)) {
    let at = index + tag.length;
    const typed = at;
    if (comment[at] === '{') at = closingAfter(comment, at, '{', '}');
    const type = comment.slice(typed + 1, at - 1).trim();
    while (/\s/.test(comment[at] ?? '')) at++;
    let written = '';
    if (comment[at] === '[') written = comment.slice(at + 1, closingAfter(comment, at, '[', ']') - 1);
    else written = comment.slice(at).match(/^[\w$.[\]]*/)[0];
    const [, path, fallback] = written.match(/^([^=]*?)\s*(?:=([\s\S]*))?$/);
    if (!path.includes('.')) types.push(type);
    named.set(path.replaceAll('[]', '').split('.').pop(), fallback?.trim());
  }
  return { named, types };
}

// A type of its own (`Partial<Look>`, `Parameters<typeof other>[0]`) describes the options in its own comment.
const OWN_TYPE = /^(?:Partial<|Readonly<|Omit<|Pick<|Parameters<)*\s*(?:typeof\b|import\(|(?!Object\b|Array\b|Record\b)[A-Z]\w*)/;

// What the comment above a function leaves out: `[line, message]` for each parameter, option, default and result not told.
function undescribed(node, comment, source, say) {
  const { named, types } = parameterTags(comment);
  const prose = comment.replace(/@returns?\b[^@]*/g, ''); // a word of the result describes no parameter
  for (const [position, parameter] of node.params.entries()) {
    const elsewhere = OWN_TYPE.test(types[position] ?? '');
    for (const { name, fallback, option } of describedParts(parameter)) {
      if (name.startsWith('_') || (option && elsewhere)) continue;
      const line = parameter.loc.start.line;
      const written = new RegExp(`(?:^|[^\\w$])${name.replaceAll('$', '\\$')}(?![\\w$])`);
      if (!named.has(name) && !written.test(prose)) say(line, `${name} is not described`);
      const said = named.get(name);
      if (said === undefined || fallback?.type !== 'Literal') continue;
      const held = source.slice(fallback.start, fallback.end);
      if (!sameDefault(said, held)) say(line, `the comment gives ${name} the default ${said}, the code ${held}`);
    }
  }
  if (givesValue(node) && !RETURNS_SAID.test(comment)) say(node.loc.start.line, 'what it returns is not said');
}

// Names of one or two letters that live longer than SHORT_NAME_LINES, each `[line, name, lines]`. A name's life runs from where
// it is bound to its last use in the block, loop or function that holds it.
function longLivedShortNames(program) {
  const found = [];
  // each holder of names: the short names bound in it, and the last line on which each is read
  const visit = (node, scopes) => {
    if (!node?.type) return;
    let here = scopes;
    const opensFunction = isFunction(node);
    if (
      opensFunction ||
      ['BlockStatement', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'CatchClause', 'Program'].includes(node.type)
    ) {
      here = [...scopes, { whole: opensFunction || node.type === 'Program', names: new Map() }];
    }
    const bind = (identifier, whole) => {
      const name = identifier.name;
      if (isLongEnough(name)) return;
      const holder = whole ? here.findLast(scope => scope.whole) : here.at(-1);
      const line = identifier.loc.start.line;
      if (!holder.names.has(name)) holder.names.set(name, { first: line, last: line });
    };
    if (opensFunction) for (const parameter of node.params) for (const name of boundNames(parameter)) bind(name, true);
    if (node.type === 'CatchClause') for (const name of boundNames(node.param)) bind(name, false);
    if (node.type === 'VariableDeclaration') {
      for (const { id } of node.declarations) for (const name of boundNames(id)) bind(name, node.kind === 'var');
    }
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') {
      const outer = opensFunction ? here.slice(0, -1) : here;
      const name = node.id?.name;
      if (name && !isLongEnough(name)) {
        const line = node.loc.start.line;
        outer.at(-1).names.set(name, { first: line, last: node.loc.end.line });
      }
    }
    if (node.type === 'Identifier' && node.name.length <= 2) {
      const holder = here.findLast(scope => scope.names.has(node.name));
      if (holder) holder.names.get(node.name).last = Math.max(holder.names.get(node.name).last, node.loc.start.line);
    }
    for (const [key, child] of Object.entries(node)) {
      if (key === 'loc') continue;
      if ((key === 'property' || key === 'key') && !node.computed && !(node.type === 'Property' && node.shorthand)) continue;
      if (Array.isArray(child)) for (const item of child) visit(item, here);
      else if (child?.type) visit(child, here);
    }
    if (here !== scopes) {
      for (const [name, { first, last }] of here.at(-1).names) {
        if (last - first >= SHORT_NAME_LINES) found.push([first, name, last - first + 1]);
      }
    }
  };
  visit(program, []);
  return found;
}

const textOf = comments =>
  comments
    .map(({ value }) => value.replace(/^\s*\*+ ?/gm, ''))
    .join('\n')
    .trim();

// The comments of a module, asked for by where they stand.
function commentIndex(comments, source) {
  const lines = source.split('\n');
  const usable = comments.filter(({ value }) => !/^\s*(?:eslint|prettier|global\b|@ts-|#__|@__)/.test(value));
  const byEnd = new Map(usable.map(comment => [comment.loc.end.line, comment]));
  // the comment, or the run of `//` lines, that ends on the line above; one that shares its line with code is that code's
  const above = line => {
    const run = [];
    let at = line - 1;
    for (let comment = byEnd.get(at); comment; comment = byEnd.get(at)) {
      if (lines[comment.loc.start.line - 1].slice(0, comment.loc.start.column).trim()) break;
      if (run.length && (comment.type === 'Block' || run[0].type === 'Block')) break;
      run.unshift(comment);
      at = comment.loc.start.line - 1;
    }
    return run;
  };
  return { usable, above };
}

// The module's own opening comment, or null: it stands before the first statement and is not that statement's comment.
function openingComment(program, { usable, above }) {
  const [first] = usable;
  if (!first) return null;
  const statement = program.body.find(node => node.directive === undefined);
  if (statement && first.start > statement.start) return null;
  const run = [first];
  for (const next of usable.slice(1)) {
    const last = run.at(-1);
    const follows = next.loc.start.line === last.loc.end.line + 1 && !(statement && next.start > statement.start);
    if (first.type === 'Block' || next.type === 'Block' || !follows) break;
    run.push(next);
  }
  if (/@(?:module|packageDocumentation)\b/.test(first.value)) return run;
  const glued = statement && above(statement.loc.start.line).includes(run.at(-1));
  return glued && !/^(?:Import|ExportAll)/.test(statement.type) && !(statement.type === 'ExportNamedDeclaration' && statement.source)
    ? null
    : run;
}

// The module's exports that it declares itself: `{ name, node, holder }`, `node` the declaration and `holder` the statement a
// comment stands above.
function exportsOf(program) {
  const declared = new Map();
  const add = (statement, holder) => {
    if (statement?.type === 'VariableDeclaration') {
      for (const { id, init } of statement.declarations)
        for (const { name } of boundNames(id)) declared.set(name, { name, node: init, holder });
    } else if (statement?.id) declared.set(statement.id.name, { name: statement.id.name, node: statement, holder });
  };
  const found = [];
  for (const statement of program.body) {
    if (statement.type === 'ExportNamedDeclaration' && statement.declaration) {
      const before = new Set(declared.keys());
      add(statement.declaration, statement);
      for (const [name, entry] of declared) if (!before.has(name)) found.push(entry);
    } else if (statement.type === 'ExportDefaultDeclaration') {
      found.push({ name: statement.declaration.id?.name ?? 'default', node: statement.declaration, holder: statement });
    } else add(statement, statement);
  }
  for (const statement of program.body) {
    if (statement.type !== 'ExportNamedDeclaration' || statement.source) continue;
    for (const { local, exported } of statement.specifiers) {
      const entry = declared.get(local.name);
      if (entry) found.push({ ...entry, name: exported.name });
    }
  }
  return found;
}

// What a visitor of the API page reads of a class beside its own comment: its public methods, and what makes one.
function* methodsOf({ name, node }) {
  if (node?.type !== 'ClassDeclaration' && node?.type !== 'ClassExpression') return;
  for (const item of node.body.body) {
    if (item.type !== 'MethodDefinition' || item.computed || item.key.type === 'PrivateIdentifier' || item.key.name.startsWith('_'))
      continue;
    yield { name: `${name}.${item.key.name}`, node: item.value, holder: item, maker: item.kind === 'constructor' };
  }
}

/**
 * Judges one module by {@link RULES}.
 *
 * @param {string} source The module's text.
 * @param {object} options
 * @param {(source: string, options: object) => object} options.parse ESTree parser that takes `onComment` (`acorn.parse`).
 * @param {string} [options.name=''] The module's file name without its ending: an opening comment has to say more than that.
 * @param {boolean} [options.script=false] A CommonJS script: its opening and its names are judged, not its exports.
 * @param {boolean} [options.moduleTag=false] Ask for a `@module` tag in the opening comment, which puts it on the API page.
 * @param {Record<string, string>} [options.knownWords] Short forms a name may use, with their meanings, beside {@link KNOWN_WORDS}.
 * @returns {Array<{ rule: string, line: number, message: string }>} Every place a rule is broken, by line. A module that cannot
 *   be parsed throws the parser's error.
 */
export function judgeModule(source, { parse, name = '', script = false, moduleTag = false, knownWords = {} }) {
  const comments = [];
  const program = parse(source, {
    sourceType: script ? 'commonjs' : 'module',
    ecmaVersion: 'latest',
    locations: true,
    allowHashBang: true,
    onComment: (block, value, start, end, from, to) =>
      comments.push({ type: block ? 'Block' : 'Line', value, start, end, loc: { start: from, end: to } }),
  });
  if (source.startsWith('#!')) comments.shift(); // the line that names the interpreter
  const known = { ...KNOWN_WORDS, ...knownWords };
  const index = commentIndex(comments, source);
  const problems = [];
  const report = (rule, line, message) => problems.push({ rule, line, message });

  const opening = openingComment(program, index);
  const moduleTagged = opening !== null && /@(?:module|packageDocumentation)\b/.test(textOf(opening));
  if (!opening || wordsBeyond(name, textOf(opening)).size < 2 * FEWEST_WORDS) report('purpose', 1, 'nothing says what the module is for');
  else if (moduleTag && !moduleTagged) {
    report('purpose', opening[0].loc.start.line, 'the opening comment has no @module tag, so the API page does not show it');
  }

  for (const [line, short, lines] of longLivedShortNames(program)) report('short-names', line, `${short} lives ${lines} lines`);

  // the comment above a declaration (one beside it stays off the API page); the module's own opening is nobody else's
  const commentOf = holder => {
    const above = index.above(holder.loc.start.line);
    return textOf(opening && moduleTagged && above.includes(opening[0]) ? [] : above);
  };
  const judgeCall = (name, line, node, text) => {
    for (const { name: option, option: named } of node.params.flatMap(describedParts)) {
      const cryptic = named ? shortWords(option, known).filter(word => !spellsOut(word, text)) : [];
      if (cryptic.length) report('shorthand', line, `${name}, option ${option}: what is "${cryptic.join('", "')}"?`);
    }
    if (node.params.length > MOST_PARAMETERS) report('long-calls', line, `${name} takes ${node.params.length} parameters in a row`);
  };
  for (const entry of script ? [] : exportsOf(program)) {
    const line = entry.holder.loc.start.line;
    const text = commentOf(entry.holder);
    const callable = isFunction(entry.node);
    const tell = (at, message) => report('parameters', at, `${entry.name}: ${message}`);
    if (wordsBeyond(entry.name, text).size < FEWEST_WORDS) {
      report('comments', line, text ? `the comment of ${entry.name} only repeats its name` : `${entry.name} has no comment`);
    } else if (callable) undescribed(entry.node, text, source, tell);
    const unread = shortWords(entry.name, known).filter(word => !spellsOut(word, text));
    if (unread.length) report('shorthand', line, `${entry.name}: what is "${unread.join('", "')}"?`);
    if (callable) judgeCall(entry.name, line, entry.node, text);
    for (const method of methodsOf(entry)) {
      const at = method.holder.loc.start.line;
      const said = commentOf(method.holder);
      if (method.maker) {
        if (text || said) undescribed(method.node, `${text}\n${said}\n@returns the instance`, source, tell);
      } else if (wordsBeyond(method.name, said).size < FEWEST_WORDS)
        report('comments', at, `${method.name} has no comment that says more than its name`);
      else undescribed(method.node, said, source, (where, message) => report('parameters', where, `${method.name}: ${message}`));
      judgeCall(method.name, at, method.node, `${text}\n${said}`);
    }
  }
  return problems.sort((a, b) => a.line - b.line);
}
