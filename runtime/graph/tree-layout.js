/**
 * Where everybody stands in a tree: a family with its couples, an organisation, whatever has one thing under another. Heads stand over the
 * middle of what is under them, couples side by side, and what is under two heads at once has a line to each. The same data always give the
 * same places. Plain numbers, for a drawing of one's own; `tree.js` draws it.
 *
 * ```js
 * import { layOutTree } from 'roamwright/runtime/graph/tree-layout.js';
 *
 * const { width, height, places, lines } = layOutTree({
 *   nodes: [{ id: 'maud' }, { id: 'orla' }, { id: 'tam' }, { id: 'isa' }, { id: 'wren' }],
 *   links: [
 *     { from: 'maud', to: 'orla' },
 *     { from: 'maud', to: 'tam' },
 *     { from: 'tam', to: 'isa', isBeside: true },
 *     { from: 'tam', to: 'wren' },
 *     { from: 'isa', to: 'wren' },
 *   ],
 * });
 * console.log(width, height, places.get('wren'), lines.length);
 * ```
 *
 * @module
 * @level page
 * @need who stands where in a family tree or an organisation
 */

import { treeRows } from './tree-rows.js';

const PASSES = 10; // times the rows are drawn towards what they are tied to
const LANE = 9; // between two lines that run beside each other between the same rows

/**
 * @typedef {import('./graph-data.js').GraphLink & { isBeside?: boolean, isUnder?: boolean }} TreeLink What two are to each other: `from` stands
 *   over `to`; where `isUnder`, under them ("is a son of", "serves"); where `isBeside`, next to them.
 */

/**
 * @typedef {object} TreeLine A line of the drawing.
 * @property {[number, number][]} points Its corners.
 * @property {TreeLink[]} links The links it stands for.
 * @property {boolean} isBeside Whether it joins two side by side.
 */

/**
 * Lays a tree out.
 *
 * @param {object} options
 * @param {import('./graph-data.js').GraphNode[]} options.nodes The nodes, in the order that decides where nothing else does.
 * @param {TreeLink[]} options.links The links. One whose end is missing is left out, and so is one that would close a circle.
 * @param {'down' | 'across'} [options.direction='down'] Whether each row stands under the one before, or beside it.
 * @param {{ width: number, height: number }} [options.box] The room one of them takes (132 by 46).
 * @param {number} [options.within] The width that those with no tie between them are to keep to: each such family is laid out for itself, and
 *   they stand in lines like words (all in one line when left out). A family wider than that stays as wide as it is.
 * @param {{ within: number, between: number, rows: number }} [options.gap] The space between a couple (22), between others in a row (16),
 *   and between two rows (44).
 * @returns {{ width: number, height: number, box: { width: number, height: number }, places: Map<string, { x: number, y: number }>, lines: TreeLine[] }}
 *   The size of it all, the middle of each node by its id, and the lines.
 */
export function layOutTree({ nodes, links, within = Infinity, ...options }) {
  const whole = layOutTogether({ nodes, links, ...options });
  if (whole.width <= within) return whole;
  const families = familiesOf(nodes, links);
  if (families.length < 2) return whole;
  const laid = families.map(family => layOutTogether({ nodes: family, links, ...options }));
  return inLines(laid, within, { between: 16, rows: 44, ...options.gap });
}

// Those who are tied to each other in any way, however far, in the order of the nodes
function familiesOf(nodes, links) {
  const heads = new Map(nodes.map(({ id }) => [id, id])),
    headOf = id => {
      let head = id;
      while (heads.get(head) !== head) head = heads.get(head);
      heads.set(id, head);
      return head;
    };
  for (const { from, to } of links) if (heads.has(from) && heads.has(to)) heads.set(headOf(to), headOf(from));
  return Array.from(Map.groupBy(nodes, ({ id }) => headOf(id)).values());
}

// Several drawings as one, set in lines from the left, each line in the middle
function inLines(laid, within, space) {
  const apart = space.between * 2,
    rows = [];
  for (const one of laid) {
    const row = rows.at(-1);
    if (row && row.width + apart + one.width <= within) {
      row.ones.push(one);
      row.width += apart + one.width;
    } else rows.push({ ones: [one], width: one.width });
  }
  const width = Math.max(...rows.map(row => row.width)),
    places = new Map(),
    lines = [];
  let top = 0;
  for (const row of rows) {
    let left = (width - row.width) / 2;
    for (const one of row.ones) {
      const [across, down] = [left, top];
      for (const [id, { x, y }] of one.places) places.set(id, { x: x + across, y: y + down });
      for (const line of one.lines) lines.push({ ...line, points: line.points.map(([x, y]) => [x + across, y + down]) });
      left += one.width + apart;
    }
    top += Math.max(...row.ones.map(({ height }) => height)) + space.rows * 0.75;
  }
  return { width, height: top - space.rows * 0.75, box: laid[0].box, places, lines };
}

function layOutTogether({ nodes, links, direction = 'down', box = { width: 132, height: 46 }, gap = {} }) {
  const isDown = direction === 'down',
    space = { within: 22, between: 16, rows: 44, ...gap },
    // laid out as if it went down; across is the same with both ways changed over
    size = isDown ? { along: box.width, deep: box.height } : { along: box.height, deep: box.width },
    ids = [...new Set(nodes.map(({ id }) => id))],
    known = new Set(ids),
    usable = links.filter(({ from, to }) => from !== to && known.has(from) && known.has(to)),
    beside = usable.filter(({ isBeside }) => isBeside),
    below = usable.filter(({ isBeside }) => !isBeside).map(link => (link.isUnder ? { ...link, from: link.to, to: link.from } : link)),
    { rows } = treeRows({ ids, down: below, beside });
  const along = placeAlong(rows, { size, space });
  const { tops, height, drawn } = drawTies(rows, along, { size, space });

  const at = new Map();
  for (const [i, row] of rows.entries())
    for (const unit of row) for (const id of unit.members) at.set(id, [along.of(unit, id), tops[i] + size.deep / 2]);
  const turned = ([a, b]) => (isDown ? [a, b] : [b, a]),
    lines = [...besideLines(beside, at, size), ...drawn].map(line => ({ ...line, points: line.points.map(turned) })),
    [across, down] = turned([along.width, height]);
  return {
    width: across,
    height: down,
    box,
    places: new Map(Array.from(at, ([id, point]) => [id, turned(point)]).map(([id, [x, y]]) => [id, { x, y }])),
    lines,
  };
}

// The middle of each unit along its row
function placeAlong(rows, { size, space }) {
  const step = size.along + space.within,
    wide = unit => (unit.members.length ? unit.members.length * step - space.within : 0),
    offset = (unit, id) => (unit.members.indexOf(id) - (unit.members.length - 1) / 2) * step,
    // where a line leaves its heads: between them
    leaves = ({ from, heads }) => (heads.length ? heads.reduce((sum, id) => sum + offset(from, id), 0) / heads.length : 0),
    arrives = ({ to, child }) => (child === null ? 0 : offset(to, child)),
    middles = new Map();
  for (const row of rows) {
    let edge = 0;
    for (const unit of row) {
      middles.set(unit, edge + wide(unit) / 2);
      edge += wide(unit) + space.between;
    }
  }
  const draw = (row, wish) => {
    const wanted = row.map(unit => {
        const wishes = wish(unit);
        return wishes.length ? wishes.reduce((sum, value) => sum + value, 0) / wishes.length : middles.get(unit);
      }),
      weights = row.map(unit => wish(unit).length || 0.05),
      apart = row.map((unit, i) => (i ? (wide(row[i - 1]) + wide(unit)) / 2 + space.between : 0));
    for (const [i, value] of nearestInOrder(wanted, weights, apart).entries()) middles.set(row[i], value);
  };
  const fromAbove = unit => unit.up.map(tie => middles.get(tie.from) + leaves(tie) - arrives(tie)),
    fromBelow = unit => unit.down.map(tie => middles.get(tie.to) + arrives(tie) - leaves(tie));
  for (let pass = 0; pass < PASSES; pass++) {
    for (const row of rows) draw(row, pass % 2 ? unit => [...fromAbove(unit), ...fromBelow(unit)] : fromAbove);
    for (const row of rows.toReversed()) draw(row, fromBelow);
  }
  const left = Math.min(...rows.flat().map(unit => middles.get(unit) - wide(unit) / 2)),
    right = Math.max(...rows.flat().map(unit => middles.get(unit) + wide(unit) / 2));
  return {
    width: rows.length ? right - left : 0,
    of: (unit, id) => middles.get(unit) - left + (id === undefined ? 0 : offset(unit, id)),
    leaves: tie => middles.get(tie.from) - left + leaves(tie),
    arrives: tie => middles.get(tie.to) - left + arrives(tie),
  };
}

/**
 * The places nearest to those wished for that keep an order and a distance: the least sum of squares.
 *
 * @param {number[]} wanted Where each would be.
 * @param {number[]} weights How much each one's wish counts.
 * @param {number[]} apart How far each has to be from the one before it.
 * @returns {number[]}
 */
export function nearestInOrder(wanted, weights, apart) {
  // without the distances they only have to rise: neighbours that would fall are put together at their mean
  const blocks = [];
  let shift = 0;
  const shifts = apart.map(gap => (shift += gap));
  for (const [i, value] of wanted.entries()) {
    let block = { sum: (value - shifts[i]) * weights[i], weight: weights[i], count: 1 };
    while (blocks.length && blocks.at(-1).sum / blocks.at(-1).weight >= block.sum / block.weight) {
      const { sum, weight, count } = blocks.pop();
      block = { sum: sum + block.sum, weight: weight + block.weight, count: count + block.count };
    }
    blocks.push(block);
  }
  return blocks.flatMap(({ sum, weight, count }) => Array(count).fill(sum / weight)).map((value, i) => value + shifts[i]);
}

// The lines between the rows, each family's own as far across as it needs, and how deep each row then stands
function drawTies(rows, along, { size, space }) {
  const tops = [],
    drawn = [];
  let top = 0;
  for (const row of rows) {
    tops.push(top);
    const families = Array.from(
        Map.groupBy(
          row.flatMap(unit => unit.down),
          tie => `${along.leaves(tie)} ${tie.heads.join(' ')}`,
        ).values(),
        ties => {
          const ends = ties.map(tie => along.arrives(tie)),
            middle = along.leaves(ties[0]),
            // to one that stands nearly under it, a line runs straight: it leaves a little beside the middle
            play = ties[0].heads.length > 1 ? space.within / 3 : ties[0].heads.length ? size.along / 4 : 0,
            start = ends.length === 1 && Math.abs(ends[0] - middle) < play ? ends[0] : middle;
          return { ties, start, ends, from: Math.min(start, ...ends), to: Math.max(start, ...ends) };
        },
      ),
      lanes = giveLanes(families),
      room = space.rows + Math.max(0, lanes - 1) * LANE,
      bottom = top + size.deep;
    for (const { ties, start, ends, lane } of families) {
      const [{ from, heads }] = ties,
        bus = bottom + space.rows / 2 + lane * LANE,
        // from between a couple it leaves at the height of the line that joins them
        leave = !from.members.length ? top : heads.length > 1 ? top + size.deep / 2 : bottom;
      for (const [i, tie] of ties.entries())
        drawn.push({
          isBeside: false,
          links: tie.links,
          points: straight([start, leave], [start, bus], [ends[i], bus], [ends[i], bottom + room]),
        });
    }
    top = bottom + room;
  }
  return { tops, drawn, height: rows.length ? tops.at(-1) + size.deep : 0 };
}

// Families whose lines would lie over each other run in lanes of their own
function giveLanes(families) {
  const ends = []; // how far each lane is taken
  for (const family of families.toSorted((a, b) => a.from - b.from)) {
    const isStraight = family.to - family.from < 1;
    let lane = isStraight ? 0 : ends.findIndex(end => end < family.from - 4);
    if (lane < 0) lane = ends.length;
    if (!isStraight) ends[lane] = family.to;
    family.lane = lane;
  }
  return ends.length;
}

// A line without the corners that turn nothing
const straight = (...points) =>
  points.filter(
    ([x, y], i) =>
      !points[i - 1] ||
      !points[i + 1] ||
      !(
        (Math.abs(x - points[i - 1][0]) < 0.5 && Math.abs(x - points[i + 1][0]) < 0.5) ||
        (Math.abs(y - points[i - 1][1]) < 0.5 && Math.abs(y - points[i + 1][1]) < 0.5)
      ),
  );

// From one of a couple to the other; round those who stand between them
function besideLines(beside, at, size) {
  return beside.map(link => {
    const [[left, y], [right]] = [at.get(link.from), at.get(link.to)].sort((one, other) => one[0] - other[0]),
      isNext = !Array.from(at.values()).some(([x, row]) => row === y && x > left && x < right),
      over = y - size.deep / 2 - 8,
      points = isNext
        ? [
            [left + size.along / 2, y],
            [right - size.along / 2, y],
          ]
        : [
            [left, y - size.deep / 2],
            [left, over],
            [right, over],
            [right, y - size.deep / 2],
          ];
    return { isBeside: true, links: [link], points };
  });
}
