/**
 * The page of lists a world's author looks things up in, `docs/catalogue/lists.md`: the fields of each row of data with what they mean, the
 * parts of a world with their options, and the names there are to choose from. It is made from the tables the engine itself checks a world's
 * data by and from the comments beside them, so it holds what the engine takes. `scripts/catalogue.mjs` writes it with the other pages.
 * @module
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_CROWD_LOOKS } from '../geometry/people/crowd-looks.js';
import { AREA_FIELDS, WAY_FIELDS } from '../geometry/land/natural-cover.js';
import { HOME_FIELDS } from '../geometry/towns/home-rows.js';
import { PEOPLES } from '../motion/crowds/crowd-kinds.js';
import { PERSON_FIELDS } from '../motion/towns/people-rows.js';
import { LAMP_FIELDS } from '../rendering/world/world-lamps.js';
import { ROAD_FIELDS } from '../rendering/world/world-land.js';
import { PLACE_FIELDS, PLACE_KINDS } from '../rendering/maps/place-kinds.js';
import { WORLD_PARTS } from '../rendering/world/world-parts.js';
import { WORLD_TREES } from '../rendering/world/world-trees.js';
import { PAGE_THEME } from '../runtime/pages/page-theme.js';

const ROWS = [
  ['A road', '`roads`', ROAD_FIELDS, 'ROAD_FIELDS', 'rendering/world/world-land.js'],
  ['An area of the land', '`land.areas`', AREA_FIELDS, 'AREA_FIELDS', 'geometry/land/natural-cover.js'],
  ['A trodden way', '`land.ways`', WAY_FIELDS, 'WAY_FIELDS', 'geometry/land/natural-cover.js'],
  ['A house', '`houses`', HOME_FIELDS, 'HOME_FIELDS', 'geometry/towns/home-rows.js'],
  ['A lamp', '`lamps`, or `lamps.list`', LAMP_FIELDS, 'LAMP_FIELDS', 'rendering/world/world-lamps.js'],
  ['A place', '`places`', PLACE_FIELDS, 'PLACE_FIELDS', 'rendering/maps/place-kinds.js'],
  ['A person', '`people`, or `people.list`', PERSON_FIELDS, 'PERSON_FIELDS', 'motion/towns/people-rows.js'],
];
const KINDS = { text: 'words', points: '`[[x, z], ...]`', line: '`[[x, z], ...]`, two or more', object: 'an object' };
const code = word => `\`${word}\``;
const cell = text => text.replaceAll('|', '\\|');
// As the formatter writes a table: each column as wide as its widest cell.
function table(heads, rows) {
  const cells = [heads, ...rows].map(row => row.map(cell)),
    wide = heads.map((_, column) => Math.max(3, ...cells.map(row => row[column].length))),
    line = row => `| ${row.join(' | ')} |`,
    [top, ...rest] = cells.map(row => line(row.map((text, column) => text.padEnd(wide[column]))));
  return [top, line(wide.map(width => '-'.repeat(width))), ...rest].join('\n');
}

/**
 * The comments beside the fields of a table.
 *
 * @param {string} source The module's text.
 * @param {string} name The table's name in it.
 * @returns {Record<string, string>} The comment of each field that has one.
 */
export function fieldComments(source, name) {
  const from = source.indexOf(`export const ${name} = Object.freeze({`);
  if (from < 0) return {};
  const body = source.slice(from, source.indexOf('\n});', from));
  return Object.fromEntries([...body.matchAll(/^ {2}'?(\w+)\??'?: .*?, \/\/ (.+)$/gm)].map(([, field, said]) => [field, said]));
}

/**
 * What a function's comment says of its options.
 *
 * @param {string} source The module's text.
 * @param {string} call The function's name.
 * @returns {Record<string, string>} Each option's text, in one line.
 */
export function optionTexts(source, call) {
  const at = source.search(new RegExp(`export (?:async )?function ${call}\\b`)),
    comment = source.slice(source.lastIndexOf('/**', at), at).replace(/^\s*\* ?/gm, ''),
    texts = {};
  for (const [, tag] of comment.matchAll(/^@param ([\s\S]*?)(?=^@|\*\/|$(?![\s\S]))/gm)) {
    let rest = tag;
    if (rest[0] === '{') {
      let deep = 0,
        end = 0;
      do deep += { '{': 1, '}': -1 }[rest[end++]] ?? 0;
      while (deep && end < rest.length);
      rest = rest.slice(end).trimStart();
    }
    const found = rest.match(/^\[?\w+\.(\w+)(?:=(?:\[[^\]]*\]|[^\]])*)?\]?\s*(?:- )?([\s\S]*)$/);
    if (found) texts[found[1]] = unlinked(found[2].replace(/\s+/g, ' ').trim());
  }
  return texts;
}
const unlinked = text => text.replace(/\{@link\s+(?:[^|}]*\|\s*|[^!}]*!)?([^}]*)\}/g, '`$1`');

const spaced = word => word.replace(/[A-Z]/g, letter => ` ${letter.toLowerCase()}`);

// Which looks there are, each once, with what is worn and carried and what is on the head.
function looks() {
  const seen = new Map(DEFAULT_CROWD_LOOKS.toReversed()); // the first of a name is the one it calls
  return [...seen].toReversed().map(([name, { fem, gear = [], either }]) => {
    const cuts = either?.[0] ?? [];
    return [
      code(name),
      fem ? 'woman' : 'man',
      gear.map(spaced).join(', '),
      [...new Set(cuts.map(({ hood, helm, hairStyle }) => (hood ? 'hood' : helm ? 'helmet' : hairStyle)).filter(Boolean))]
        .map(spaced)
        .join(', '),
    ];
  });
}

/**
 * The page.
 *
 * @param {string} root The engine's folder.
 * @param {{ path: string, exported: string[] }[]} components The modules, to find each part's by its function.
 * @returns {string} Markdown.
 * @throws {Error} For a field or an option nothing is said of.
 */
export function worldListsPage(root, components) {
  const read = path => readFileSync(join(root, path), 'utf8'),
    silent = [],
    said = (texts, field, where) => texts[field] || (silent.push(`${where}: ${field}`), '');
  const rows = ROWS.map(([title, option, fields, name, path]) => {
    const comments = fieldComments(read(path), name),
      lines = Object.entries(fields).map(([key, kind]) => {
        const field = key.replace('?', '');
        return [
          code(field) + (field === key ? ' (needed)' : ''),
          Array.isArray(kind) ? kind.map(code).join(', ') : (KINDS[kind] ?? kind),
          said(comments, field, path),
        ];
      });
    return `### ${title}\n\nIn ${option}.\n\n${table(['Field', 'Holds', 'What it is'], lines)}`;
  });
  const parts = Object.entries(WORLD_PARTS).map(([part, { call, options }]) => {
    const { path } = components.find(({ path: at }) => new RegExp(`export (?:async )?function ${call}\\b`).test(read(at))),
      texts = { ...optionTexts(read(path), call), ...(part === 'houses' && housesTexts(read)) };
    return `### ${part}\n\n${code(call)} of ${code(path)}.\n\n${table(
      ['Option', 'What it is'],
      options.map(option => [code(option), said(texts, option, `${path}: ${call}`)]),
    )}`;
  });
  const theme = fieldComments(read('runtime/pages/page-theme.js'), 'PAGE_THEME'),
    colors = Object.entries(PAGE_THEME).map(([name, value]) => [code(name), code(value), said(theme, name, 'runtime/pages/page-theme.js')]);
  if (silent.length) throw new Error(`nothing is said of ${silent.join('; ')}`);
  return [
    '---\ntitle: Lists\n---',
    '# What a world’s data may hold',
    '<!-- Made from the tables of the modules by scripts/world-lists.mjs (`make docs`): change it there. -->',
    'The lists behind [Make a world](../make-a-world.md): the fields of each row, the parts and their options, and the names there are.',
    '## Rows of data',
    ...rows,
    '## Names to choose from',
    '### Kinds of places',
    table(
      ['Kind', 'Called'],
      Object.entries(PLACE_KINDS).map(([kind, called]) => [code(kind), called]),
    ),
    '### Trees',
    `In \`trees.kinds\`: ${WORLD_TREES.map(code).join(', ')}.`,
    '### Looks of people',
    'In `look` of a person. Of the cuts of hair one is drawn by chance; who has a `hair` color goes without the hood or the helmet.',
    table(['Look', 'Who', 'Wears and carries', 'On the head'], looks()),
    '### Peoples',
    'In `kind` of a person, or of `people` for all of them. One of your own (`defineKind`, [Make a new kind](../make-a-new-kind.md)) stands beside these.',
    table(
      ['Kind', 'Who they are'],
      Object.entries(PEOPLES).map(([kind, { title }]) => [code(kind), title]),
    ),
    '### Colors and letters of the page',
    'Custom properties of a stylesheet, each with `--rw-` before it: `--rw-accent`.',
    table(['Name', 'Unless given', 'What it is for'], colors),
    '## Parts of a world and their options',
    'In `createWorld`, each by its name: `false` for none, an object of these options, or a function that makes another. Left out it is the engine’s own; houses, lamps, films and a wiki are none unless given.',
    ...parts,
  ].join('\n\n');
}

// Houses are planned by one module and stood by another.
const housesTexts = read => optionTexts(read('geometry/towns/home-rows.js'), 'planHomes');
