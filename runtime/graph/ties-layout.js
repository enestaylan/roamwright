/**
 * Who stands where in a drawing of ties: each group in a box of its own, the boxes packed to a width, and everybody in the place of their
 * box that keeps the lines short and apart. The same data and width always give the same places. For some hundred nodes at most: a larger
 * graph is laid out by `graph-layout.js`.
 *
 * ```js
 * import { layOutTies } from 'roamwright/runtime/graph/ties-layout.js';
 *
 * const { height, boxes, places } = layOutTies({
 *   kinds: [{ id: 'crew', name: 'The crew' }, { id: 'port', name: 'The port' }],
 *   nodes: [{ id: 'orla', kind: 'crew', name: 'Orla' }, { id: 'tam', kind: 'crew', name: 'Tam' }, { id: 'isa', kind: 'port', name: 'Isa' }],
 *   links: [{ from: 'orla', says: 'taught', to: 'tam' }, { from: 'tam', says: 'married', to: 'isa' }],
 *   width: 600,
 * });
 * console.log(height, boxes[0].kind.name, places.get('isa'));
 * ```
 *
 * @module
 * @level page
 * @need who stands where in a drawing of who knows whom
 */

import { mulberry32 } from '../../math/numbers/random.js';

const TRIES = 8000;
const WORK = 2e7; // links compared in all: what a layout may cost
const APART = 9; // half the space between two boxes
const TITLE = 30; // over a row of boxes, for their names
const TITLE_LETTER = 9.2; // how wide a letter of those is, about, and the space round one
const TITLE_SPACE = 30;
const LETTER = 6.5; // how wide a letter of a line's words is, about
const FACES = 52; // of a line's length, what the faces at its ends take,
const NAMES = 72; // and what a face and a name take of one that goes up or down
// a line through a node, one across another, and one too short for its words, as so many cells of length
const COST = Object.freeze({ through: 14, crossing: 2.5, short: 10 });

/**
 * What is written along a link's line.
 *
 * @param {import('./graph-data.js').GraphLink & { short?: string }} link
 * @returns {string}
 */
export const wordsOn = ({ short, says }) => short || says || '';

/**
 * How long the words along a line are.
 *
 * @param {string} words
 * @returns {number} In pixels, about.
 */
export const lengthOf = words => words.length * LETTER;

/**
 * Lays ties out.
 *
 * @param {object} options
 * @param {import('./graph-data.js').GraphKind[]} options.kinds The groups, in order; each has a box.
 * @param {import('./graph-data.js').GraphNode[]} options.nodes The nodes; one whose kind is not among `kinds` has no place.
 * @param {(import('./graph-data.js').GraphLink & { short?: string })[]} [options.links=[]] The links. A line is given room for its words.
 * @param {number} [options.width=1000] How wide the drawing is.
 * @param {number} [options.cellWidth=158] The least room a node has across, for its name and the words on its lines.
 * @param {number} [options.cellHeight=156] The room it has down.
 * @param {number} [options.seed=1] Another gives other places.
 * @returns {{ width: number, height: number, boxes: { kind: import('./graph-data.js').GraphKind, x: number, y: number, width: number, height: number }[],
 *   places: Map<string, { x: number, y: number }> }} The boxes, and each node's middle by its id.
 */
export function layOutTies({ kinds, nodes, links = [], width = 1000, cellWidth = 158, cellHeight = 156, seed = 1 }) {
  const across = Math.max(1, Math.floor(width / cellWidth)),
    cell = { width: width / across, height: cellHeight },
    groups = kinds.map(kind => ({ kind, members: nodes.filter(node => node.kind === kind.id) })).filter(({ members }) => members.length);
  const { boxes, cells, height } = placeBoxes(groups, { across, cell });
  const at = placeNodes(groups, cells, { links, cell, random: mulberry32(seed) });
  return { width, height, boxes, places: at };
}

// Cells a group should have: some to spare, so that its lines find a way
const roomFor = count => (count > 3 ? Math.ceil(count * 1.25) : count);

// The fewest rows in which these groups stand beside each other, and how many cells across each then takes; null where they do not fit
function shelfOf(groups, across, cell) {
  // over each there is room for its name
  const least = groups.map(({ kind }) =>
    Math.min(across, Math.ceil(((kind.name ?? kind.id).length * TITLE_LETTER + TITLE_SPACE + 2 * APART) / cell.width)),
  );
  if (least.reduce((sum, count) => sum + count, 0) > across) return null;
  const needs = groups.map(({ members }) => roomFor(members.length));
  // in one row, a line to the next but one would run through whoever stands between
  for (let rows = groups.some(({ members }) => members.length > 3) ? 2 : 1; ; rows++) {
    const columns = needs.map((need, i) => Math.max(least[i], Math.ceil(need / rows)));
    let spare = across - columns.reduce((sum, count) => sum + count, 0);
    if (spare < 0) continue;
    // what is left over goes to the fullest
    for (; spare > 0; spare--) {
      const fullness = needs.map((need, i) => need / (columns[i] * rows));
      columns[fullness.indexOf(Math.max(...fullness))]++;
    }
    return { rows, columns };
  }
}

// Puts the groups, in their order, on shelves as low as can be
function placeBoxes(groups, { across, cell }) {
  const best = [{ height: 0, from: 0, shelf: null }]; // for the first n groups
  for (let n = 1; n <= groups.length; n++)
    for (let from = n - 1; from >= 0 && n - from <= across; from--) {
      const shelf = shelfOf(groups.slice(from, n), across, cell);
      if (!shelf) continue;
      const height = best[from].height + TITLE + shelf.rows * cell.height;
      if (!best[n] || height < best[n].height) best[n] = { height, from, shelf };
    }
  const boxes = [],
    cells = [];
  for (let n = groups.length; n > 0; n = best[n].from) {
    const { from, shelf } = best[n],
      top = best[from].height;
    let column = 0;
    shelf.columns.forEach((columns, i) => {
      const x = column * cell.width;
      boxes[from + i] = {
        kind: groups[from + i].kind,
        x: x + APART,
        y: top + APART,
        width: columns * cell.width - 2 * APART,
        height: TITLE + shelf.rows * cell.height - 2 * APART,
      };
      cells[from + i] = cellsOf({ x, y: top + TITLE, columns, rows: shelf.rows, cell });
      column += columns;
    });
  }
  return { boxes, cells, height: best[groups.length].height };
}

// The middles of a box's cells, each other row and column a little aside so that three in a line are rare
function cellsOf({ x, y, columns, rows, cell }) {
  const aside = columns > 1 ? 0.09 : 0.05,
    middles = [];
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++)
      middles.push({
        x: x + (column + 0.5 + (row % 2 ? aside : -aside)) * cell.width,
        y: y + (row + 0.36 + (column % 2 ? 0.1 : -0.04)) * cell.height,
      });
  return middles;
}

// Gives everybody a cell of their group's box, then changes two about for as long as that makes the drawing clearer
function placeNodes(groups, cells, { links, cell, random }) {
  const people = [], // { group, x, y } of every node, and of every empty cell after them
    indexOf = new Map();
  groups.forEach(({ members }, group) =>
    members.forEach((node, i) => {
      indexOf.set(node.id, people.length);
      people.push({ group, ...cells[group][i] });
    }),
  );
  const count = people.length;
  groups.forEach(({ members }, group) => cells[group].slice(members.length).forEach(middle => people.push({ group, ...middle })));
  const mates = groups.map((_, group) => [...people.keys()].filter(i => people[i].group === group)),
    ends = links
      .map(link => [indexOf.get(link.from), indexOf.get(link.to), lengthOf(wordsOn(link))])
      .filter(([a, b]) => a !== undefined && b !== undefined && a !== b),
    state = { people, count, ends, unit: Math.hypot(cell.width, cell.height) };
  const tries = ends.length ? Math.min(TRIES, Math.ceil(WORK / (ends.length * (ends.length / 2 + count)))) : 0;
  let cost = costOf(state);
  for (let i = 0; i < tries; i++) {
    const a = Math.floor(random() * count),
      among = mates[people[a].group],
      b = among[Math.floor(random() * among.length)],
      warmth = 1.5 * (1 - i / tries) ** 2; // at first a worse drawing is kept now and then, or it would stick at the first good one
    if (a === b) continue;
    swap(people[a], people[b]);
    const next = costOf(state);
    if (next <= cost || random() < Math.exp((cost - next) / (warmth + 1e-6))) cost = next;
    else swap(people[a], people[b]);
  }
  return new Map(Array.from(indexOf, ([id, i]) => [id, { x: people[i].x, y: people[i].y }]));
}

function swap(p, q) {
  const { x, y } = p;
  p.x = q.x;
  p.y = q.y;
  q.x = x;
  q.y = y;
}

// How hard the drawing is to read: long lines, lines too short for their words, through somebody, across each other
function costOf({ people, count, ends, unit }) {
  let cost = 0;
  for (let i = 0; i < ends.length; i++) {
    const from = people[ends[i][0]],
      to = people[ends[i][1]],
      words = ends[i][2],
      long = Math.hypot(to.x - from.x, to.y - from.y),
      room = long - (Math.abs(to.y - from.y) > Math.abs(to.x - from.x) ? NAMES : FACES);
    cost += long / unit;
    if (words > room) cost += (COST.short * (words - room)) / words;
    for (let n = 0; n < count; n++) if (people[n] !== from && people[n] !== to && isNear(from, to, people[n])) cost += COST.through;
    for (let j = i + 1; j < ends.length; j++) {
      const c = people[ends[j][0]],
        d = people[ends[j][1]];
      if (from !== c && from !== d && to !== c && to !== d && areCrossed(from, to, c, d)) cost += COST.crossing;
    }
  }
  return cost;
}

// Whether a line runs over a node or its name
function isNear(a, b, { x, y }) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    middle = y + 12,
    t = Math.max(0, Math.min(1, ((x - a.x) * dx + (middle - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(a.x + dx * t - x, a.y + dy * t - middle) < 42;
}

const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/**
 * Whether two lines cross.
 *
 * @param {{ x: number, y: number }} a One end of the first.
 * @param {{ x: number, y: number }} b Its other end.
 * @param {{ x: number, y: number }} c One end of the second.
 * @param {{ x: number, y: number }} d Its other end.
 * @returns {boolean}
 */
export function areCrossed(a, b, c, d) {
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}
