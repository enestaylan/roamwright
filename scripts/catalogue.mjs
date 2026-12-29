/**
 * Writes the catalogue of the engine's modules, `docs/catalogue/`, all from their comments, so that the pages cannot fall behind the code:
 * a page that lists every need; one for each level, its contents; and one for each folder, which names every module of it once: a component
 * with its example, and under it the modules that only it is made of. A folder with more than `MOST_ON_A_PAGE` components has a page for
 * each of the `LETTERS` its modules begin with.
 *
 *   node scripts/catalogue.mjs           writes the pages
 *   node scripts/catalogue.mjs --check   refuses pages that are behind, a component half described, a module without its level, an export
 *                                        without its comment, and a new public module without its need
 *   node scripts/catalogue.mjs --start   writes the first pages of the folders, with every public module that has no need yet
 *
 * Each module says its level in one line of its opening comment; a public one also says what it is needed for. The smallest call that runs
 * belongs in the same comment, or in an `@example`; one that gives a list of kinds shows the list in use in its place:
 *
 *   @level whole                          one of: matter, part, whole, place, world, page
 *   @need a house from a line of data     read after "I need"
 *   @cost One draw for each material.     only where there is something to say
 *
 * What it gives back and how it ends are read from the `@returns` of the function its example calls, and the examples that use it are found.
 *
 * A module is public, and owes a need, when one of these holds ({@link publicModules}); every other is an inner part and owes only its level:
 *
 * - an `index.js` names it, as the face of a folder does;
 * - a module of another folder, or one of the examples, imports it;
 * - it makes a list of kinds that an option takes by their names: a comment says `keyof typeof import('...').KINDS`.
 *
 * The public modules from before this rule stand in the folders' pages under "Public, without an example yet". Those pages are themselves the
 * list, which only shrinks: a module that has its need leaves it, and one that is not in it is refused.
 *
 * An export's comment is the doc comment above it, and says more than its type: the API reference leaves out what stands after `@type`. Where
 * one statement makes several names, the comment above speaks of each, or the name has a comment beside it ({@link silentExports}).
 * @module
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'acorn';
import { walkFiles } from './module-graph.mjs';
import { worldListsPage } from './world-lists.mjs';

const FOLDERS = ['geometry', 'math', 'motion', 'rendering', 'runtime'];
const PAGES = 'docs/catalogue';
const MOST_EXAMPLES = 2; // named for one component
const MOST_ON_A_PAGE = 100; // components of a folder, some 100 KB of text
const LETTERS = ['a-f', 'g-l', 'm-r', 's-z']; // what the modules of one page of a larger folder begin with
const OWED = 'Public, without an example yet'; // the heading of the list that only shrinks

/** The six levels, each built from the one before it: the page's title, and what stands on it. */
export const LEVELS = Object.freeze({
  matter: [
    'Matter and motion',
    'What everything is made of and moved by: skin, stone, cloth, wood, water, light; chance, a curve, a spring.',
  ],
  part: ['Parts', 'What a whole is put together from: a hand, a garment, a wall, a floor, a wheel. Take one to make a kind of your own.'],
  whole: ['Wholes', 'One thing by itself: a person, a horse, a house, a ship, a tree. Take it as it is, or vary it by its options.'],
  place: ['Groups and places', 'Many together, and where they are: a crowd, a herd, a street, a quarter, a harbour, a stretch of land.'],
  world: [
    'A world',
    'What holds for the whole of it: sky, weather, sound, the visitor who walks and flies, and what keeps the frame rate.',
  ],
  page: ['A page', 'What stands round the world on the screen: its keys, its search, its panels.'],
});
const ORDER = Object.keys(LEVELS);

const slashes = path => path.split(sep).join('/');
const plain = comment => comment.replace(/^\/\*\*\s*|\s*\*\/$/g, '').replace(/^\s*\* ?/gm, '');
// A comment's `{@link geometry/x!y | words}` as the words it shows.
const unlinked = text => text.replace(/\{@link\s+(?:[^|}]*\|\s*|\S+\s+|[^!}]*!)?([^}]*)\}/g, '`$1`');

/** The text of a comment's tag, to the next tag or the end; null where there is none. */
const tagText = (comment, tag) =>
  comment.match(new RegExp(`^@${tag}\\b[ \\t]*([\\s\\S]*?)(?=^@\\w|^\`\`\`|$(?![\\s\\S]))`, 'm'))?.[1].trim() ?? null;

/** What a braced type begins with, to its own closing brace: `@returns {{ a: () => { b: 1 } }} text` in two. */
function typeAndText(returns) {
  if (returns[0] !== '{') return ['', returns];
  let depth = 0,
    at = 0;
  do depth += returns[at] === '{' ? 1 : returns[at] === '}' ? -1 : 0;
  while (depth && ++at < returns.length);
  return [returns.slice(1, at).trim(), returns.slice(at + 1).trim()];
}

/** The names an object type holds, at its outer level. */
function namesOf(type) {
  if (type[0] !== '{') return [];
  const names = [];
  let depth = 0,
    from = 1;
  const inner = type.slice(0, -1) + ',';
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if ('{([<'.includes(c)) depth++;
    else if ('})]'.includes(c) || (c === '>' && inner[i - 1] !== '=')) depth--;
    else if ((c === ',' || c === ';') && depth === 1) {
      const name = inner.slice(from, i).match(/^\s*([\w$]+)\??\s*:/)?.[1];
      if (name) names.push(name);
      from = i + 1;
    }
  }
  return names;
}

// The statements of a module with its comments, each comment under the place it ends at.
function parsed(source) {
  const comments = new Map(),
    { body } = parse(source, {
      sourceType: 'module',
      ecmaVersion: 'latest',
      onComment: (block, text, start, end) => comments.set(end, { text, start, isDoc: block && text[0] === '*' }),
    });
  return { body, comments };
}

const boundNames = pattern =>
  pattern.type === 'Identifier'
    ? [pattern.name]
    : pattern.type === 'ObjectPattern'
      ? pattern.properties.flatMap(({ value, argument }) => boundNames(value ?? argument))
      : pattern.type === 'ArrayPattern'
        ? pattern.elements.filter(Boolean).flatMap(boundNames)
        : boundNames(pattern.left ?? pattern.argument);

// Every name a module makes and gives; one it only passes on from another is that one's.
const namesGiven = source =>
  parsed(source).body.flatMap(({ type, declaration, specifiers, source: from }) =>
    type !== 'ExportNamedDeclaration' || from
      ? []
      : declaration
        ? (declaration.declarations ?? [declaration]).flatMap(({ id }) => boundNames(id))
        : specifiers.map(({ exported }) => exported.name),
  );

// Whether a comment speaks of a name: by the name itself, or by a word of it, as "how far it hangs" does of HANG.
function isNamedIn(name, text) {
  const said = text.toLowerCase().match(/[a-z0-9]+/g) ?? [],
    words = name
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .toLowerCase()
      .split(/[_$]+/)
      .filter(Boolean);
  return said.includes(name.toLowerCase()) || words.some(word => word.length > 2 && said.some(each => each.startsWith(word.slice(0, 5))));
}

// Whether anything is left of a comment without its `@type`, which the reference does not print.
const saysMore = text => /\w/.test(plain(`/*${text}*/`).replace(/@type\b[\s\S]*?(?=^@|\s@\w|$(?![\s\S]))/gm, ''));

/**
 * The exports of a module that the API reference has nothing to say of.
 *
 * @param {string} source The module's text.
 * @returns {string[]} The names it makes and gives with no doc comment above them, or one that tells only its type.
 */
export function silentExports(source) {
  const { body, comments } = parsed(source),
    above = at => comments.get(source.slice(0, at).trimEnd().length),
    isOpening = comment => /^@module\b/m.test(plain(comment.text)),
    said = new Map(); // each name a statement makes, and whether anything is said of it
  const given = new Set();
  for (const statement of body) {
    const made = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (statement.type === 'ExportNamedDeclaration' && !statement.source)
      for (const { local } of statement.specifiers) given.add(local.name);
    if (!made || !/^(?:Function|Class|Variable)Declaration$/.test(made.type)) continue;
    const parts = made.declarations ?? [made];
    let text = null; // the last doc comment, which holds for the names after it too
    for (const part of parts) {
      const own = above(part === parts[0] ? statement.start : part.start),
        isTold = !!own?.isDoc && !isOpening(own) && saysMore(own.text),
        beside = /^[,;]?[ \t]*\/[/*]/.test(source.slice(part.end));
      if (isTold) text = own.text;
      for (const name of boundNames(part.id)) {
        said.set(name, text !== null && (isTold || beside || isNamedIn(name, text)));
        if (made !== statement) given.add(name);
      }
    }
  }
  return [...given].filter(name => said.get(name) === false);
}

/**
 * The names in a frozen list or table a module makes, as `SURFACE = Object.freeze({ brick: 1 })`.
 *
 * @param {string} source The module's text.
 * @param {string} name The list's name.
 * @returns {string[] | null} Its words or keys in their order; null where the name is no such list.
 */
export function kindsOf(source, name) {
  if (!new RegExp(`^(?:export )?const ${name} = Object\\.freeze\\(`, 'm').test(source)) return null;
  const { body } = parsed(source),
    { init } = body.flatMap(node => (node.declaration ?? node).declarations ?? []).find(({ id }) => id.name === name),
    [held] = init.arguments,
    words =
      held?.type === 'ObjectExpression'
        ? held.properties.map(({ key, computed }) => (key && !computed ? (key.name ?? String(key.value)) : null))
        : held?.type === 'ArrayExpression'
          ? held.elements.map(each => (typeof each?.value === 'string' ? each.value : null))
          : [];
  return words.length && words.every(word => word !== null) ? words : null;
}

// The engine's modules one takes: those it imports, lazily or not, and those whose kinds its comments take by name.
function takenBy(path, source) {
  const at = given => posix.join(posix.dirname(path), given),
    code = source.replace(/\/\*\*[\s\S]*?\*\//g, '');
  return {
    takes: [...code.matchAll(/^(?:import|export|\})[^;'"]*?(?:from )?'(\.[^']+)';|\bimport\('(\.[^']+)'\)/gm)].map(([, plainly, lazily]) =>
      at(plainly ?? lazily),
    ),
    lists: [...source.matchAll(/keyof typeof import\('(\.[^']+)'\)/g)].map(([, given]) => at(given)),
  };
}

/**
 * Reads what a module's comments say of it as a component.
 *
 * @param {string} path Under the engine's root, as `geometry/towns/house-kit.js`.
 * @param {string} source
 * @returns {{ path: string, level: string | null, need: string | null, exported: string[], wrong: string[], [more: string]: any }} `level` null where it says
 *   none; `takes` the modules it imports and `lists` those whose kinds an option of it takes by name; `about` its comment's first part; `wrong` what is missing or not allowed, a line each. One with a `need` has `shown` (the function its
 *   example calls, else the list of kinds or, of a module of measures alone, the measure it uses), `example`, `gives`, `ends`, `cost` and `kinds`, the lists of the module that its example names.
 */
export function readComponent(path, source) {
  const opening = source.match(/^\s*(\/\*\*[\s\S]*?\*\/)/)?.[1] ?? '',
    head = plain(opening).replaceAll('\r', ''),
    level = tagText(head, 'level'),
    need = tagText(head, 'need')?.replace(/\s+/g, ' ') ?? null,
    wrong = [];
  const exported = namesGiven(source);
  const about = unlinked(head.split(/^(?:@\w|```)/m)[0].split(/\n\s*\n/)[0])
    .replace(/\s+/g, ' ')
    .trim();
  const found = { path, level, need, exported, wrong, about, ...takenBy(path, source) };
  const silent = silentExports(source);
  if (silent.length)
    wrong.push(`${path}: nothing is said of ${silent.join(', ')}: write a /** */ above the export, what it is for and what it gives`);
  if (level === null)
    wrong.push(
      `${path}: it says no level: add a line "@level <${ORDER.join('|')}>" to its opening comment (what stands on which: docs/architecture.md)`,
    );
  else if (!LEVELS[level]) wrong.push(`${path}: @level ${level || 'is empty'}: it is one of ${ORDER.join(', ')}`);
  if (need === null) return found;
  const exampled = [...source.matchAll(/\/\*\*[\s\S]*?\*\//g)]
      .map(([comment]) => tagText(plain(comment).replaceAll('```js', ''), 'example'))
      .find(Boolean),
    example = head.match(/^```js\n([\s\S]*?)^```$/m)?.[1].trimEnd() ?? exampled ?? null;
  if (!example) {
    wrong.push(`${path}: a component without its smallest example: add a \`\`\`js block to its opening comment`);
    return found;
  }
  const code = example.replace(/^import .*$/gm, ''),
    makes = (name, start) => new RegExp(`^(?:export )?${start.replace('NAME', name)}`, 'm').test(source),
    named = exported.filter(name => new RegExp(`\\b${name}\\b`).test(code)),
    kinds = named.map(name => [name, kindsOf(source, name)]).filter(([, words]) => words),
    doesWork = exported.some(
      name => makes(name, '(?:(?:async )?function\\*?|class) NAME\\b') || makes(name, 'const NAME = (?!Object\\.|/\\* @__PURE__).*=>'),
    ),
    shown =
      named.find(name => new RegExp(`\\b${name}\\(`).test(code)) ??
      named.find(name => makes(name, 'const NAME = Object\\.freeze\\(')) ??
      (doesWork ? undefined : named[0]); // a module of measures alone: one of them in use
  if (!shown) {
    wrong.push(`${path}: its example calls none of what it exports (${exported.join(', ')})`);
    return found;
  }
  const before = source.slice(0, source.search(new RegExp(`^(?:export )?(?:async )?(?:function\\*?|const|class) ${shown}\\b`, 'm'))),
    doc = before.trimEnd().endsWith('*/') ? plain(before.slice(before.lastIndexOf('/**')).trim()) : '',
    [type, text] = typeAndText(tagText(doc, 'returns') ?? ''),
    names = namesOf(type.trim()),
    ends = names.includes('dispose') || /`dispose(?:\(\))?`/.test(text);
  return Object.assign(found, {
    shown,
    example,
    kinds,
    gives: unlinked(text).replace(/\s+/g, ' ') || (names.length ? names.map(name => `\`${name}\``).join(', ') + '.' : ''),
    ends,
    cost: tagText(head, 'cost')?.replace(/\s+/g, ' ') ?? null,
  });
}

const MOVED = /^\/\*\*(?:(?!\*\/)[\s\S])*@deprecated/; // an opening comment that sends the reader to the new path

/**
 * Reads every module of the engine's folders.
 *
 * @param {string} root The repository.
 * @returns {ReturnType<typeof readComponent>[]} In order of path. The folders' own lists (`index.js`) are left out, and
 *   the old paths of what has moved.
 */
export function readComponents(root) {
  return FOLDERS.flatMap(folder => walkFiles(join(root, folder)))
    .map(file => slashes(relative(root, file)))
    .filter(path => path.endsWith('.js') && !path.endsWith('/index.js'))
    .sort()
    .map(path => [path, readFileSync(join(root, path), 'utf8')])
    .filter(([, source]) => !MOVED.test(source))
    .map(([path, source]) => readComponent(path, source));
}

/**
 * Where a page imports each exported name from: the package by itself, or the path of the module that makes it.
 *
 * @param {string} root The repository.
 * @param {ReturnType<typeof readComponents>} components
 * @returns {Map<string, string>}
 */
export function importPaths(root, components) {
  const from = new Map();
  for (const { path, exported } of components) for (const name of exported) if (!from.has(name)) from.set(name, `roamwright/${path}`);
  const lists = FOLDERS.map(folder => readFileSync(join(root, folder, 'index.js'), 'utf8')).join('\n');
  for (const [, names] of lists.matchAll(/^export \{([^}]*)\} from /gm))
    for (const name of names.split(',').filter(each => each.trim())) from.set(name.trim().split(' as ').at(-1), 'roamwright');
  return from;
}

/**
 * An example with every import it needs: the component by its path, what else the engine gives, and Three.js.
 *
 * @param {{ example: string, shown: string, path: string, exported: string[] }} component
 * @param {Map<string, string>} from {@link importPaths}
 * @returns {string} One that has its own imports is left as it is.
 */
export function withImports({ example, shown, path, exported }, from) {
  if (/^import /m.test(example)) return example;
  const code = example.replace(/'[^'\n]*'/g, '').replace(/\/\/.*$/gm, ''),
    used = [...new Set(code.match(/(?<!(?<!\.)\.|\w)[a-zA-Z]\w*\b(?!\s*:)/g))],
    byPath = new Map();
  for (const name of [shown, ...used]) {
    const isOwn = exported.includes(name),
      isMade = new RegExp(`(?:const|let|function)\\s+(?:\\{[^}]*)?\\b${name}\\b`).test(code);
    if (!isOwn && (!from.has(name) || isMade || !/[a-z][A-Z]|^[A-Z]|\d/.test(name))) continue;
    const at = isOwn ? `roamwright/${path}` : from.get(name);
    byPath.set(at, (byPath.get(at) ?? new Set()).add(name));
  }
  const lines = [...byPath]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([at, names]) => `import { ${[...names].sort().join(', ')} } from '${at}';`);
  if (used.includes('THREE')) lines.unshift("import * as THREE from 'three';");
  return `${lines.join('\n')}\n\n${example}`;
}

/** The examples whose code imports a component, by its path or by its name from the package. */
function usersOf(component, examples) {
  const byName = new RegExp(`import \\{[^}]*\\b${component.shown}\\b[^}]*\\} from 'roamwright'`);
  return examples.filter(({ source }) => source.includes(`'roamwright/${component.path}'`) || byName.test(source)).slice(0, MOST_EXAMPLES);
}

const folderOf = path => posix.dirname(path);

/**
 * The modules that are given to everybody, by the rule at the head of this module.
 *
 * @param {ReturnType<typeof readComponents>} components
 * @param {{ path: string, source: string }[]} faces Every `index.js` of the engine.
 * @param {{ source: string }[]} examples The examples' code.
 * @returns {Set<string>} Their paths.
 */
export function publicModules(components, faces, examples) {
  const found = new Set(faces.flatMap(({ path, source }) => takenBy(path, source).takes));
  for (const { path, takes, lists } of components) {
    for (const taken of takes) if (folderOf(taken) !== folderOf(path)) found.add(taken);
    for (const taken of lists) if (taken !== path) found.add(taken);
  }
  for (const { source } of examples) for (const [, taken] of source.matchAll(/'roamwright\/([^']+\.js)'/g)) found.add(taken);
  return found;
}

// The one component each inner part is made for: who imports it, through other inner parts too. None where several do, or nobody.
function madeFor(components, isOpen) {
  const users = new Map(components.map(({ path }) => [path, []]));
  for (const component of components) for (const taken of component.takes) users.get(taken)?.push(component);
  const reached = (path, seen) => {
    if (seen.has(path)) return [];
    seen.add(path);
    return users.get(path).flatMap(user => (isOpen(user) ? [user.path] : reached(user.path, seen)));
  };
  return new Map(
    components
      .filter(component => !isOpen(component))
      .map(({ path }) => [path, [...new Set(reached(path, new Set()))]])
      .filter(([, owners]) => owners.length === 1)
      .map(([path, [owner]]) => [path, owner]),
  );
}

const firstSentence = text => text.match(/^[\s\S]*?[.!?](?=\s+[^a-z\s]|$)/)?.[0] ?? text;

const anchor = need =>
  need
    .toLowerCase()
    .replace(/[^\w\- ]/g, '')
    .replaceAll(' ', '-');
// the page's name in the API pages' list, with those that stand under it, then its heading
const headed = (title, short = title, below = []) => [
  `---\ntitle: ${short}\n${below.length ? `children:\n${below.map(page => `  - ${page}\n`).join('')}` : ''}---`,
  `# ${title}`,
];
const MADE = '<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->';

const counted = (count, one) => `${count} ${one}${count === 1 ? '' : 's'}`;

// The page each module stands on: its folder's, or in a large folder the one for its first letter; an inner part goes with its component.
function placed(components, listed, owners) {
  const sizes = new Map();
  for (const { path } of listed) sizes.set(folderOf(path), (sizes.get(folderOf(path)) ?? 0) + 1);
  return ({ path }) => {
    const at = owners.get(path) ?? path,
      folder = folderOf(at),
      letters = sizes.get(folder) > MOST_ON_A_PAGE && LETTERS.find(range => posix.basename(at)[0] <= range[2]);
    return { folder, letters, page: `${folder.replaceAll('/', '-')}${letters ? `-${letters}` : ''}.md` };
  };
}

/**
 * The pages of the catalogue.
 *
 * @param {ReturnType<typeof readComponents>} components
 * @param {{ name: string, source: string }[]} examples The examples' code.
 * @param {Map<string, string>} from Where each name is imported from ({@link importPaths}).
 * @param {Set<string>} [isPublic] The public modules' paths ({@link publicModules}).
 * @returns {Record<string, string>} Each page's text by its file name.
 */
export function cataloguePages(components, examples, from, isPublic = new Set()) {
  const isListed = ({ need, shown }) => !!(need && shown),
    isOpen = component => isListed(component) || isPublic.has(component.path),
    byNeed = (a, b) => a.need.localeCompare(b.need),
    listed = components.filter(isListed),
    owners = madeFor(components, isOpen),
    pageOf = placed(components, listed, owners),
    of = level => listed.filter(component => component.level === level).sort(byNeed),
    linkTo = component => `${pageOf(component).page}#${anchor(component.need)}`,
    capital = need => need[0].toUpperCase() + need.slice(1),
    pages = {};

  const insides = new Map();
  for (const component of components)
    if (owners.has(component.path))
      insides.set(owners.get(component.path), [...(insides.get(owners.get(component.path)) ?? []), component]);
  const line = ({ path, about }) => `- \`${path}\`: ${firstSentence(about)}`,
    within = ({ path }) => (insides.get(path) ?? []).map(line);

  const folders = new Map(); // each page with the modules that stand on it by themselves
  for (const component of components) {
    const { page, folder, letters } = pageOf(component);
    if (!folders.has(page)) folders.set(page, { folder, letters, own: [], all: 0 });
    folders.get(page).all++;
    if (!owners.has(component.path)) folders.get(page).own.push(component);
  }

  pages['README.md'] = [
    ...headed('I need …', 'What a world can take', [...folders.keys()]),
    MADE,
    'What a world can take from Roamwright, from the smallest to the largest. Each level is made of the one before it, so what a whole is made from can be taken by itself for a kind of your own: see [How Roamwright is put together](../architecture.md). To begin with nothing, follow [Make a world](../make-a-world.md); what a world’s data may hold is in the [lists](lists.md).',
    'Each need leads to its smallest example. [By folder](#by-folder) stands every module of the engine, those that a component is made of too.',
    ...ORDER.filter(level => of(level).length).flatMap(level => [
      `## ${LEVELS[level][0]}`,
      LEVELS[level][1],
      of(level)
        .map(component => `- [${component.need}](${linkTo(component)}): \`${component.shown}\``)
        .join('\n'),
    ]),
    '## By folder',
    [...folders]
      .map(([page, { folder, letters, own, all }]) => {
        const needs = own.filter(isListed).length;
        return `- [${folder}${letters ? `, ${letters}` : ''}](${page}): ${counted(needs, 'component')}, ${counted(all - needs, 'other module')}`;
      })
      .join('\n'),
  ].join('\n\n');

  ORDER.forEach((level, i) => {
    const [title, about] = LEVELS[level],
      beside = [
        i > 0 && `made of: [${LEVELS[ORDER[i - 1]][0]}](${ORDER[i - 1]}.md)`,
        i < 5 && `goes into: [${LEVELS[ORDER[i + 1]][0]}](${ORDER[i + 1]}.md)`,
      ];
    pages[`${level}.md`] = [
      ...headed(title),
      MADE,
      about,
      `Level ${i + 1} of 6; ${beside.filter(Boolean).join('; ')}. [All needs](README.md).`,
      ...of(level).flatMap(component => [
        `## ${capital(component.need)}`,
        `\`${component.shown}\` of \`${component.path}\`: [its smallest example](${linkTo(component)}).`,
      ]),
    ].join('\n\n');
  });

  for (const [page, { folder, letters, own }] of folders) {
    const title = `${folder}${letters ? `, ${letters}` : ''}`,
      owed = own.filter(component => !isListed(component) && isOpen(component)),
      shared = own.filter(component => !isOpen(component)),
      lines = [
        ...headed(title),
        MADE,
        `Every module of \`${folder}/\`${letters ? ` whose name begins with ${letters.replace('-', ' to ')}` : ''}, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).`,
      ];
    for (const component of own.filter(isListed).sort(byNeed)) {
      const users = usersOf(component, examples).map(({ name }) => `[${name}](../../examples/${name})`),
        said = [
          component.gives && `**Gives back:** ${component.gives.replace(/([^.])$/, '$1.')}`,
          component.ends && '**Ends:** `dispose()`.',
          component.cost && `**Costs:** ${component.cost}`,
          users.length > 0 && `**Shown by:** ${users.join(', ')}.`,
        ].filter(Boolean),
        inner = within(component);
      lines.push(
        `## ${capital(component.need)}`,
        `\`${component.shown}\` of \`${component.path}\` ([${LEVELS[component.level][0]}](${component.level}.md)). ${component.about}`,
        `\`\`\`js\n${withImports(component, from)}\n\`\`\``,
      );
      if (said.length) lines.push(said.join(' '));
      for (const [name, words] of component.kinds) lines.push(`**In \`${name}\`:** ${words.map(word => `\`${word}\``).join(', ')}.`);
      if (inner.length) lines.push('**Made of:**', inner.join('\n'));
    }
    if (owed.length)
      lines.push(`## ${OWED}`, owed.map(each => [line(each), ...within(each).map(part => `  ${part}`)].join('\n')).join('\n'));
    if (shared.length) lines.push('## Inner parts that several share', shared.map(line).join('\n'));
    pages[page] = lines.join('\n\n');
  }
  return Object.fromEntries(Object.entries(pages).map(([name, text]) => [name, text + '\n']));
}

/**
 * The public modules that owe a need and are not among those from before the rule.
 *
 * @param {ReturnType<typeof readComponents>} components
 * @param {Set<string>} isPublic {@link publicModules}
 * @param {string[]} before The texts of the pages as they were written last.
 * @returns {string[]} A line for each, with what to add.
 */
export function newlyOwed(components, isPublic, before) {
  const kept = new Set(
    before.flatMap(text =>
      [...(text.split(`\n## ${OWED}\n`)[1]?.split('\n## ')[0] ?? '').matchAll(/^- `([^`]+)`/gm)].map(([, path]) => path),
    ),
  );
  return components
    .filter(({ path, need }) => need === null && isPublic.has(path) && !kept.has(path))
    .map(
      ({ path }) =>
        `${path}: a world can take it, and it does not say what for: add "@need <what somebody looks for, read after I need>" and its smallest example in a \`\`\`js block to its opening comment; or keep it inside its folder: out of index.js, and imported by no other folder`,
    );
}

function main(root, mode) {
  const components = readComponents(root),
    examples = readdirSync(join(root, 'examples'), { recursive: true })
      .filter(name => name.endsWith('.js'))
      .sort()
      .map(name => ({ name, source: readFileSync(join(root, 'examples', name), 'utf8') })),
    faces = FOLDERS.flatMap(folder => walkFiles(join(root, folder)))
      .map(file => slashes(relative(root, file)))
      .filter(path => path.endsWith('/index.js'))
      .map(path => ({ path, source: readFileSync(join(root, path), 'utf8') })),
    isPublic = publicModules(components, faces, examples),
    pages = {
      ...cataloguePages(components, examples, importPaths(root, components), isPublic),
      'lists.md': worldListsPage(root, components) + '\n',
    },
    written = existsSync(join(root, PAGES)) ? readdirSync(join(root, PAGES)).filter(name => name.endsWith('.md')) : [],
    before = new Map(written.map(name => [name, readFileSync(join(root, PAGES, name), 'utf8')])),
    gone = written.filter(name => !(name in pages)),
    failed = components.flatMap(({ wrong }) => wrong);
  if (mode !== '--start') failed.push(...newlyOwed(components, isPublic, [...before.values()]));
  else if ([...before.values()].some(text => text.includes(`\n## ${OWED}\n`)))
    failed.push(`the list of what is "${OWED}" is there already: it only shrinks`);
  if (mode === '--check') {
    const behind = [...Object.keys(pages).filter(name => before.get(name) !== pages[name]), ...gone];
    failed.push(...behind.map(name => `${PAGES}/${name} is behind the code: run npm run catalogue (make docs does it too)`));
  } else if (!failed.length) {
    mkdirSync(join(root, PAGES), { recursive: true });
    for (const [name, text] of Object.entries(pages)) writeFileSync(join(root, PAGES, name), text);
    for (const name of gone) unlinkSync(join(root, PAGES, name));
  }
  if (failed.length) {
    console.error(failed.map(line => `catalogue: ${line}`).join('\n'));
    return 1;
  }
  console.log(
    `catalogue: ${components.filter(({ need }) => need).length} components; ${components.filter(({ path, need }) => !need && isPublic.has(path)).length} public modules from before the rule still owe a need; each module says its level, and each export what it is`,
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = main(fileURLToPath(new URL('../', import.meta.url)), process.argv[2] ?? '');
