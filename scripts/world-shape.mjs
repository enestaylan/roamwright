/**
 * Tells how far a world is a thin one: data, recipes over the engine's parts, and adapters, with nothing made by hand. Each module
 * is judged one of these:
 *
 * - `data`: values and nothing that does anything: the rows and tables of a place, a people or a page;
 * - `recipe`: this world's own (it names something of it, or takes its data), and all it does is to call for parts and wholes;
 * - `adapter`: it hands this world's values to the engine, or the engine's things on to this world, and no more;
 * - `none` of these: something in it is made by hand, or any world could use it. It is made of the engine's parts instead, or the
 *   part it lacks is built in the engine.
 *
 * What is made by hand is counted, file by file: shapes, meshes, materials, shaders and movements, each place one, and lines of
 * code that say nothing of this world. The check reads code, not meaning, so the rules are few and simple ({@link HAND}).
 *
 * What was there before the check is kept as a list, and a count may only fall. A world runs it with `npx roamwright check shape`
 * (`check-world.mjs`), beside `world-code.mjs`, which tells of the functions any world could use.
 *
 * Its arguments: none checks against the list; `--table` shows how each folder is judged; paths of files or folders show every place
 * in them; `--lower` takes into the list what has fallen; `--moved <old> <new>...` gives the counts of a module that was renamed or
 * split to the modules it became; `--start` writes the first list.
 * @module
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { walkAstNodes } from './module-graph.mjs';
import { listText, lowered, readList, risen } from './readable.mjs';
import { LEAST_LINES, MEND_LINES, readWorldModules } from './world-code.mjs';

/** What is made by hand, each with what to do about it. The keys are the names the kept counts are written under. */
export const HAND = Object.freeze({
  shapes: 'take a part, a kind or a kit of the engine; where it has none, build the part there',
  meshes: 'let the kit, the set or the space that holds the shapes make the mesh',
  materials: 'take the engine’s material by its name, or tell a new one there',
  shaders: 'build it in the engine, with uniforms or parameters for what this world sets',
  movements: 'give the thing a motion of the engine’s, with this world’s pace and reach',
  code: 'build it in the engine, with parameters for what may differ; where it is this world’s own, take its values from the data',
});

/** What a module can be, in the order a table shows it. */
export const FORMS = Object.freeze(['data', 'recipe', 'adapter', 'none']);

const LIST_HEAD = `# What each file still makes by hand, from before the check (roamwright's scripts/world-shape.mjs): shapes, meshes, materials,
# shaders and movements by the place, code by the line. Written by the check, never by hand: a count may only fall.
# \`--lower\` takes in what has fallen, \`--moved <old> <new>...\` a module that was renamed or split.
`;

// The calls of a builder that lay a bare shape, each with the fewest values it is given: what has fewer is something else.
const BUILDER_CALLS = {
  add: 3,
  addShape: 2,
  addStone: 3,
  block: 7,
  box: 7,
  loft: 2,
  raw: 2,
  ring: 4,
  rod: 3,
  stitch: 2,
  third: 3,
  triangles: 2,
};

const MESHES = /^(?:Batched|Instanced|Skinned)?Mesh$|^(?:Points|Sprite|Line|LineSegments|LineLoop)$/;
const SHADER = /\bgl_[A-Z]|#include <|\bvoid main\b|\b(?:uniform|varying|attribute) (?:float|vec|mat|sampler)|\bvec[234]\(/;
const TINT = /^vec[234]\([-\d., ]+\)$/; // a colour or a place told to a shader: a value, no code
const PLACED = /^(?:position|rotation|quaternion|scale)$/; // what of an object a movement changes
const SETTERS = /^(?:set|setScalar|setFromAxisAngle|setY|setX|setZ)$/;
const TIME = /^(?:t|dt|now|ms|time|seconds|elapsed|elapsedTime|delta|clock|phase|age)$/;

const PLACES_SHOWN = 8; // of one file and rule, when a count has risen

const slashes = path => path.split(sep).join('/');

const nameOf = callee => callee.property?.name ?? callee.name ?? '';
const saysTime = node => [...walkAstNodes(node)].some(({ type, name }) => type === 'Identifier' && TIME.test(name));
const isFunction = node => /Function(?:Declaration|Expression)$/.test(node?.type ?? '');
// `const back = definePart('back', { … }, (into, own) => { … })`: a function too, though a call makes it.
const wrapsFunction = ({ node }) =>
  node.declarations?.some(({ init }) => init?.type === 'CallExpression' && init.arguments.some(isFunction));
const isPlaced = node => node?.type === 'MemberExpression' && !node.computed && PLACED.test(node.property.name);

// Which rule of HAND a node breaks, if any.
function handOf(node, text, shapeCalls) {
  if (node.type === 'NewExpression') {
    const name = nameOf(node.callee);
    if (/Geometry$/.test(name)) return 'shapes';
    if (MESHES.test(name)) return 'meshes';
    if (/(?:Material|Texture)$/.test(name)) return 'materials';
  } else if (node.type === 'CallExpression') {
    const { callee, arguments: given } = node;
    if (callee.type === 'Identifier') return shapeCalls.has(callee.name) ? 'shapes' : null;
    if (callee.type !== 'MemberExpression' || callee.computed) return null;
    const name = callee.property.name;
    const isWhole = given.length >= BUILDER_CALLS[name] || (name !== 'add' && given.some(({ type }) => type === 'SpreadElement')); // or its numbers come as a row
    if (Object.hasOwn(BUILDER_CALLS, name) && isWhole && typeof given[0].value !== 'string') return 'shapes';
    if (SETTERS.test(name) && isPlaced(callee.object) && given.some(saysTime)) return 'movements';
  } else if (node.type === 'AssignmentExpression') {
    const { left, right } = node;
    if (left.type === 'MemberExpression' && isPlaced(left.object) && saysTime(right)) return 'movements';
  } else if (node.type === 'TemplateLiteral' || (node.type === 'Literal' && typeof node.value === 'string'))
    return SHADER.test(text.slice(node.start, node.end)) && !TINT.test(node.value ?? '') ? 'shaders' : null;
  return null;
}

/**
 * Judges the modules of a world.
 *
 * @param {object} options What `readWorldModules` of `world-code.mjs` takes, and:
 * @param {string[]} options.data The folders and modules of the world's data.
 * @param {string[]} [options.shapeCalls=[]] Names of functions of this world, or of the engine, that lay a bare shape, as a stick from
 *   one point to another: each call of one is a shape.
 * @returns {Map<string, { form: string, lines: number, places: Array<{ rule: string, line: number, lines?: number, name?: string }> }>}
 *   Each module by its path: what it is (one of {@link FORMS}), its length in lines, and every place in it made by hand.
 */
export function judgeWorldShape({ shapeCalls = [], ...options }) {
  const isData = path => options.data.some(place => path === place || path.startsWith(`${place}/`)),
    calls = new Set(shapeCalls),
    judged = new Map();
  for (const [file, { text, tree, parts, named }] of readWorldModules({ ...options, withData: true })) {
    const places = [];
    for (const node of walkAstNodes(tree)) {
      const rule = handOf(node, text, calls);
      if (rule) places.push({ rule, line: node.loc.start.line });
    }
    const makers = parts.filter(part => part.isMaker || wrapsFunction(part));
    for (const { own, isSourced, isAdapter, lines, line, names } of makers)
      if (!own && !isSourced && !isAdapter && lines >= LEAST_LINES) places.push({ rule: 'code', line, lines, name: names.join(', ') });
    let form = 'recipe';
    if (places.length) form = 'none';
    else if (isData(file)) form = 'data';
    else if (!parts.length || (makers.length && makers.every(({ isAdapter }) => isAdapter))) form = 'adapter';
    else if (!makers.length) form = 'data';
    else if (!named) form = 'adapter';
    judged.set(file, { form, lines: text.split('\n').length - 1, places });
  }
  return judged;
}

/**
 * Counts what was found by hand: the places of each rule, and for `code` its lines.
 *
 * @param {ReturnType<typeof judgeWorldShape>} judged What {@link judgeWorldShape} found.
 * @returns {Record<string, Record<string, number>>} The counts of each file that has any, by rule.
 */
export function countHand(judged) {
  const counts = {};
  for (const [file, { places }] of judged)
    for (const { rule, lines = 1 } of places) {
      counts[file] ??= {};
      counts[file][rule] = (counts[file][rule] ?? 0) + lines;
    }
  return counts;
}

/**
 * Gives the counts kept for a module to those it became, so that a rename or a split raises nothing: each new one gets what it holds,
 * as long as the old one's count lasts. Where the old module still stands, it keeps what is still in it.
 *
 * @param {Record<string, Record<string, number>>} allowed The kept counts.
 * @param {Record<string, Record<string, number>>} counts Today's ({@link countHand}).
 * @param {string} from The old module.
 * @param {string[]} into The new ones.
 * @returns {Record<string, Record<string, number>>} The kept counts after the move.
 */
export function handOver(allowed, counts, from, into) {
  const next = { ...allowed, [from]: {} };
  for (const [rule, most] of Object.entries(allowed[from] ?? {})) {
    let left = most;
    for (const file of [from, ...into]) {
      const has = next[file]?.[rule] ?? 0,
        takes = Math.min(left, Math.max(0, (counts[file]?.[rule] ?? 0) - has));
      if (takes) next[file] = { ...next[file], [rule]: has + takes };
      left -= takes;
    }
  }
  if (!Object.keys(next[from]).length) delete next[from];
  return next;
}

// The folder a module is shown under: the first two of its path, and one more where that folder holds folders of its own.
const folderOf = (file, deep) => {
  const folders = file.split('/').slice(0, -1);
  return folders.slice(0, deep.has(folders.slice(0, 2).join('/')) ? 3 : 2).join('/');
};

/**
 * Lays the judgement out as a table, a row a folder: how many modules it has of each form, and what is made by hand in them.
 *
 * @param {ReturnType<typeof judgeWorldShape>} judged What {@link judgeWorldShape} found.
 * @param {string[]} [split=[]] Folders whose own folders get a row each.
 * @returns {string} The table, its columns as wide as they need.
 */
export function shapeTable(judged, split = []) {
  const deep = new Set(split),
    columns = ['modules', 'lines', ...FORMS, ...Object.keys(HAND)],
    empty = () => Object.fromEntries(columns.map(column => [column, 0])),
    rows = new Map(),
    whole = empty();
  for (const [file, { form, lines, places }] of judged) {
    const folder = folderOf(file, deep);
    if (!rows.has(folder)) rows.set(folder, empty());
    for (const row of [rows.get(folder), whole]) {
      row.modules++;
      row.lines += lines;
      row[form]++;
      for (const place of places) row[place.rule] += place.lines ?? 1;
    }
  }
  const lines = [
      ['folder', ...columns],
      ...[...rows]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([folder, row]) => [folder, ...columns.map(column => String(row[column] || '-'))]),
      ['all', ...columns.map(column => String(whole[column]))],
    ],
    widths = lines[0].map((_, i) => Math.max(...lines.map(line => line[i].length)));
  return lines.map(line => line.map((cell, i) => (i ? cell.padStart(widths[i]) : cell.padEnd(widths[i]))).join('  ')).join('\n');
}

const totalOf = counts => {
  const sum = {};
  for (const rules of Object.values(counts)) for (const [rule, count] of Object.entries(rules)) sum[rule] = (sum[rule] ?? 0) + count;
  return Object.keys(HAND)
    .filter(rule => sum[rule])
    .map(rule => `${sum[rule]} ${rule === 'code' ? 'lines of code' : rule}`)
    .join(', ');
};

/**
 * Runs the check for a world and prints what it finds.
 *
 * @param {object} options What {@link judgeWorldShape} takes, and:
 * @param {string} options.root The world's repository.
 * @param {string} options.counts The path of the kept list under it.
 * @param {string[]} [options.split=[]] Folders whose own folders get a row each in the table.
 * @param {(name: string) => string[]} [options.hintsFor] What the engine has that sounds like a module's or a function's name, told below it.
 * @param {string[]} [options.args=[]] What it was asked for (the head of this module).
 * @param {{ log: Function, error: Function }} [options.out=console] Where it prints.
 * @returns {number} 0 where nothing is worse than the list, else 1: a process's exit code.
 */
export function runWorldShape({ root, counts: listPath, split = [], hintsFor = () => [], args = [], out = console, ...reading }) {
  const judged = judgeWorldShape({ root, ...reading }),
    isMove = args.includes('--moved'),
    asked = args.filter(arg => !arg.startsWith('--')).map(path => slashes(relative(resolve(root), resolve(root, path))));
  if (args.includes('--table')) {
    out.log(shapeTable(judged, split));
    return 0;
  }
  if (asked.length && !isMove) {
    for (const [file, { form, places }] of judged) {
      if (!asked.some(path => file === path || file.startsWith(`${path}/`))) continue;
      out.log(`${file}: ${form}`);
      for (const { rule, line, lines, name } of places) out.log(`  ${file}:${line}: ${rule}${lines ? `: ${name} (${lines} lines)` : ''}`);
    }
    return 0;
  }
  const counts = countHand(judged),
    listFile = join(root, listPath),
    write = list => writeFileSync(listFile, listText(list, { rules: HAND, head: LIST_HEAD }));
  if (args.includes('--start')) {
    if (existsSync(listFile)) throw new Error(`${listPath} is there already: its counts may only fall (--lower)`);
    write(counts);
    out.log(`world shape: ${listPath} started: ${totalOf(counts)}`);
    return 0;
  }
  const isKept = existsSync(listFile);
  let allowed = isKept ? readList(readFileSync(listFile, 'utf8'), HAND) : {};
  if (isMove) {
    const [from, ...into] = asked;
    if (!into.length || into.some(file => !judged.has(file))) throw new Error('--moved <old> <new>...: the new modules have to be there');
    allowed = handOver(allowed, counts, from, into);
    write(allowed);
  }
  const worse = risen(counts, allowed).filter(({ rule, now, most }) => rule !== 'code' || now > most + (isKept ? MEND_LINES : 0));
  for (const { file, rule, now, most } of worse) {
    out.error(`world shape: ${file}: ${rule}: ${now} made by hand, where ${most} are kept. To do: ${HAND[rule]}.`);
    const places = judged.get(file).places.filter(place => place.rule === rule);
    for (const { line, lines, name } of places.slice(0, PLACES_SHOWN))
      out.error(`  ${file}:${line}${lines ? `: ${name} (${lines} lines)` : ''}`);
    if (places.length > PLACES_SHOWN) out.error(`  and ${places.length - PLACES_SHOWN} more: name the file to see them all`);
  }
  for (const file of new Set(worse.map(({ file: told }) => told))) {
    const names = [basename(file, '.js'), ...judged.get(file).places.map(({ name }) => name ?? '')];
    for (const hint of new Set(names.flatMap(hintsFor))) out.error(`  ${file}: is it this? ${hint}`);
  }
  if (worse.length) {
    if (isKept)
      out.error('world shape: the list only falls; a module that was renamed or split takes its counts along with --moved <old> <new>...');
    return 1;
  }
  const kept = lowered(counts, allowed);
  if (args.includes('--lower')) write(kept);
  const isLower = JSON.stringify(kept) !== JSON.stringify(allowed) && !args.includes('--lower');
  out.log(
    `world shape: ${judged.size} modules, nothing more made by hand; left: ${totalOf(counts) || 'nothing'}` +
      (isLower ? ' (fewer than kept: --lower takes that in)' : ''),
  );
  return 0;
}
