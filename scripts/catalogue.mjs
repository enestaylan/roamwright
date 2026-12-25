/**
 * Writes the catalogue of the engine's components, `docs/catalogue/`: a page for each level and one that lists every need, all from the
 * opening comments of the modules, so that the pages cannot fall behind the code.
 *
 *   node scripts/catalogue.mjs           writes the pages
 *   node scripts/catalogue.mjs --check   refuses pages that are behind, a component half described, and a new module without its level
 *   node scripts/catalogue.mjs --lower   writes the counts of modules without a level that have fallen into the list
 *
 * A module says its level in one line of its opening comment; one that a world can take by itself also says what it is needed for, and
 * then stands in the catalogue. The smallest call that runs belongs in the same comment, or in an `@example`:
 *
 *   @level whole                          one of: matter, part, whole, place, world, page
 *   @need a house from a line of data     read after "I need"
 *   @cost One draw for each material.     only where there is something to say
 *
 * What it gives back and how it ends are read from the `@returns` of the function its example calls, and the examples that use it are found.
 * @module
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { walkFiles } from './module-graph.mjs';
import { worldListsPage } from './world-lists.mjs';

const { parseYaml } = createRequire(import.meta.url)('../tools/yaml.cjs');

const FOLDERS = ['geometry', 'math', 'motion', 'rendering', 'runtime'];
const PAGES = 'docs/catalogue';
const COUNTS = 'scripts/catalogue-counts.yaml';
const COUNTS_HEAD =
  '# How many modules of each folder do not say their level yet (`@level`, scripts/catalogue.mjs). A count may only fall.\n';
const MOST_EXAMPLES = 2; // named for one component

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

/**
 * Reads what a module's comments say of it as a component.
 *
 * @param {string} path Under the engine's root, as `geometry/towns/house-kit.js`.
 * @param {string} source
 * @returns {{ path: string, level: string | null, need: string | null, exported: string[], wrong: string[], [more: string]: any }} `level` null where it says
 *   none; `wrong` what is missing or not allowed, a line each. One with a `need` has `shown` (the function its example calls), `about`,
 *   `example`, `gives`, `ends` and `cost`.
 */
export function readComponent(path, source) {
  const opening = source.match(/^\s*(\/\*\*[\s\S]*?\*\/)/)?.[1] ?? '',
    head = plain(opening).replaceAll('\r', ''),
    level = tagText(head, 'level'),
    need = tagText(head, 'need')?.replace(/\s+/g, ' ') ?? null,
    wrong = [];
  const exported = [
    ...[...source.matchAll(/^export (?:async )?(?:function\*?|const|class) (\w+)/gm)].map(([, name]) => name),
    ...[...source.matchAll(/^export \{([^}]*)\};$/gm)].flatMap(([, names]) =>
      names
        .split(',')
        .map(name => name.trim())
        .filter(Boolean),
    ),
  ];
  const found = { path, level, need, exported, wrong };
  if (level !== null && !LEVELS[level]) wrong.push(`${path}: @level ${level || 'is empty'}: it is one of ${ORDER.join(', ')}`);
  if (need === null) return found;
  if (level === null) wrong.push(`${path}: it says @need and no level: add a line "@level <${ORDER.join('|')}>" to its opening comment`);
  const exampled = [...source.matchAll(/\/\*\*[\s\S]*?\*\//g)]
      .map(([comment]) => tagText(plain(comment).replaceAll('```js', ''), 'example'))
      .find(Boolean),
    example = head.match(/^```js\n([\s\S]*?)^```$/m)?.[1].trimEnd() ?? exampled ?? null;
  if (!example) {
    wrong.push(`${path}: a component without its smallest example: add a \`\`\`js block to its opening comment`);
    return found;
  }
  const shown = exported.find(name => new RegExp(`(?<!import .*)\\b${name}\\(`).test(example.replace(/^import .*$/gm, '')));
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
    about: unlinked(head.split(/^(?:@\w|```)/m)[0].split(/\n\s*\n/)[0])
      .replace(/\s+/g, ' ')
      .trim(),
    example,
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

const anchor = need =>
  need
    .toLowerCase()
    .replace(/[^\w\- ]/g, '')
    .replaceAll(' ', '-');
// the page's name in the API pages' list, then its heading
const headed = (title, short = title) => [`---\ntitle: ${short}\n---`, `# ${title}`];
const MADE = '<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->';

/**
 * The pages of the catalogue.
 *
 * @param {ReturnType<typeof readComponents>} components
 * @param {{ name: string, source: string }[]} examples The examples' code.
 * @param {Map<string, string>} from Where each name is imported from ({@link importPaths}).
 * @returns {Record<string, string>} Each page's text by its file name.
 */
export function cataloguePages(components, examples, from) {
  const listed = components.filter(({ need, shown }) => need && shown),
    pages = {},
    of = level => listed.filter(component => component.level === level).sort((a, b) => a.need.localeCompare(b.need));
  const list = level => of(level).map(({ need, shown }) => `- [${need}](${level}.md#${anchor(need)}): \`${shown}\``);
  pages['README.md'] = [
    ...headed('I need …', 'What a world can take'),
    MADE,
    'What a world can take from Roamwright, from the smallest to the largest. Each level is made of the one before it, so what a whole is made from can be taken by itself for a kind of your own: see [How Roamwright is put together](../architecture.md). To begin with nothing, follow [Make a world](../make-a-world.md); what a world’s data may hold is in the [lists](lists.md).',
    'Not every module stands here yet; the [API reference](https://enestaylan.github.io/roamwright/docs/) has them all.',
    ...ORDER.filter(level => of(level).length).flatMap(level => [`## ${LEVELS[level][0]}`, LEVELS[level][1], list(level).join('\n')]),
  ].join('\n\n');
  ORDER.forEach((level, i) => {
    const [title, about] = LEVELS[level],
      beside = [
        i > 0 && `made of: [${LEVELS[ORDER[i - 1]][0]}](${ORDER[i - 1]}.md)`,
        i < 5 && `goes into: [${LEVELS[ORDER[i + 1]][0]}](${ORDER[i + 1]}.md)`,
      ];
    const lines = [...headed(title), MADE, about, `Level ${i + 1} of 6; ${beside.filter(Boolean).join('; ')}. [All needs](README.md).`];
    for (const component of of(level)) {
      const users = usersOf(component, examples).map(({ name }) => `[${name}](../../examples/${name})`),
        said = [
          component.gives && `**Gives back:** ${component.gives.replace(/([^.])$/, '$1.')}`,
          component.ends && '**Ends:** `dispose()`.',
          component.cost && `**Costs:** ${component.cost}`,
          users.length > 0 && `**Shown by:** ${users.join(', ')}.`,
        ].filter(Boolean);
      lines.push(
        `## ${component.need[0].toUpperCase()}${component.need.slice(1)}`,
        `\`${component.shown}\` of \`${component.path}\`. ${component.about}`,
        `\`\`\`js\n${withImports(component, from)}\n\`\`\``,
      );
      if (said.length) lines.push(said.join(' '));
    }
    pages[`${level}.md`] = lines.join('\n\n');
  });
  return Object.fromEntries(Object.entries(pages).map(([name, text]) => [name, text + '\n']));
}

/**
 * Counts what is left to do.
 *
 * @param {ReturnType<typeof readComponents>} components
 * @returns {Record<string, number>} How many modules of each folder say no level.
 */
export function countUnlevelled(components) {
  const counts = Object.fromEntries(FOLDERS.map(folder => [folder, 0]));
  for (const { path, level } of components) if (level === null) counts[path.split('/')[0]]++;
  return counts;
}

function main(root, mode) {
  const components = readComponents(root),
    examples = readdirSync(join(root, 'examples'), { recursive: true })
      .filter(name => name.endsWith('.js'))
      .sort()
      .map(name => ({ name, source: readFileSync(join(root, 'examples', name), 'utf8') })),
    pages = { ...cataloguePages(components, examples, importPaths(root, components)), 'lists.md': worldListsPage(root, components) + '\n' },
    counts = countUnlevelled(components),
    kept = existsSync(join(root, COUNTS)) ? parseYaml(readFileSync(join(root, COUNTS), 'utf8')) : {},
    failed = components.flatMap(({ wrong }) => wrong);
  for (const folder of FOLDERS)
    if (counts[folder] > (kept[folder] ?? Infinity))
      failed.push(
        `${folder}/: ${counts[folder]} modules say no level, ${kept[folder]} did: add a line " * @level <${ORDER.join('|')}>" to the opening comment of each new one (what stands on which level: docs/architecture.md)`,
      );
  if (mode === '--check') {
    for (const [name, text] of Object.entries(pages)) {
      const file = join(root, PAGES, name);
      if (!existsSync(file) || readFileSync(file, 'utf8') !== text)
        failed.push(`${PAGES}/${name} is behind the code: run npm run catalogue (make docs does it too)`);
    }
  } else if (!failed.length) {
    mkdirSync(join(root, PAGES), { recursive: true });
    for (const [name, text] of Object.entries(pages)) writeFileSync(join(root, PAGES, name), text);
  }
  if (failed.length) {
    console.error(failed.map(line => `catalogue: ${line}`).join('\n'));
    return 1;
  }
  if (mode === '--lower') writeFileSync(join(root, COUNTS), COUNTS_HEAD + FOLDERS.map(folder => `${folder}: ${counts[folder]}\n`).join(''));
  const listed = components.filter(({ need }) => need).length;
  console.log(
    `catalogue: ${listed} components; ${Object.values(counts).reduce((sum, count) => sum + count, 0)} modules left to say their level`,
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = main(fileURLToPath(new URL('../', import.meta.url)), process.argv[2] ?? '');
