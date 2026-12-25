/**
 * Which row of a tree everybody stands in, and in what order, so that few lines cross: the first half of `tree-layout.js`. Those who stand
 * side by side (a couple) are one unit and share a row; whoever is under another is at least one row lower. A line that passes a row on its
 * way down holds a place there, so that it runs through nobody.
 * @module
 * @level page
 */

const SWEEPS = 12; // times the rows are put in order by those above and below

/**
 * @typedef {object} TreeUnit What stands in a row as one: somebody, a couple, or a line passing through.
 * @property {string[]} members Their ids, from left to right; none for a line.
 * @property {number} row From 0 at the top.
 * @property {TreeTie[]} up What ties it to the row above.
 * @property {TreeTie[]} down What ties it to the row below.
 */

/**
 * @typedef {object} TreeTie A line between two rows that follow each other.
 * @property {TreeUnit} from The unit above.
 * @property {TreeUnit} to The unit below.
 * @property {string[]} heads Who of the unit above it comes from (none where it comes from a line).
 * @property {string | null} child Whom of the unit below it leads to (null where it leads to a line).
 * @property {object[]} links The links it draws.
 */

/**
 * Puts nodes in rows.
 *
 * @param {object} options
 * @param {string[]} options.ids The nodes, in the order that decides where nothing else does.
 * @param {{ from: string, to: string }[]} options.down Links from one above to one below. One that would close a circle is left out.
 * @param {{ from: string, to: string }[]} options.beside Links between two who stand side by side.
 * @returns {{ rows: TreeUnit[][], ties: TreeTie[] }}
 */
export function treeRows({ ids, down, beside }) {
  const units = unitsOf(ids, beside),
    unitOf = new Map(units.flatMap(unit => unit.members.map(id => [id, unit]))),
    families = familiesOf(down, unitOf);
  setRows(units, families);
  const rows = Array.from({ length: Math.max(0, ...units.map(({ row }) => row + 1)) }, () => []),
    ties = tieRows(families);
  for (const tie of ties) {
    tie.from.down.push(tie);
    tie.to.up.push(tie);
  }
  startOrder(units, rows);
  sortRows(rows);
  const places = new Map(rows.flatMap(row => row.map((unit, i) => [unit, (i + 0.5) / row.length])));
  for (const unit of units) turnUnit(unit, places);
  return { rows, ties };
}

// Those who are joined side by side, each chain from one of its ends
function unitsOf(ids, beside) {
  const next = new Map(ids.map(id => [id, []]));
  for (const { from, to } of beside) {
    next.get(from).push(to);
    next.get(to).push(from);
  }
  const met = new Set(),
    units = [];
  for (const id of ids) {
    if (met.has(id)) continue;
    const all = reached(id, next),
      end = all.find(one => next.get(one).length < 2) ?? id;
    const members = reached(end, next);
    for (const one of members) met.add(one);
    units.push({ members, row: 0, up: [], down: [] });
  }
  return units;
}

// Everybody a chain leads to, one after the other
function reached(first, next) {
  const met = new Set([first]),
    open = [first],
    all = [];
  while (open.length) {
    const id = open.pop();
    all.push(id);
    for (const other of next.get(id)) if (!met.has(other)) (met.add(other), open.push(other));
  }
  return all;
}

// The children of the same heads together: one line leaves the heads and parts to each of them
function familiesOf(down, unitOf) {
  const heads = new Map(); // by child, then by the unit its heads are in
  for (const link of down) {
    const from = unitOf.get(link.from),
      to = unitOf.get(link.to);
    if (from === to) continue;
    const ofChild = heads.get(link.to) ?? new Map();
    heads.set(link.to, ofChild.set(from, [...(ofChild.get(from) ?? []), link]));
  }
  const families = new Map();
  for (const [child, byUnit] of heads)
    for (const [unit, links] of byUnit) {
      const from = unit.members.filter(id => links.some(link => link.from === id)),
        key = JSON.stringify(from),
        family = families.get(key) ?? { unit, heads: from, children: [] };
      family.children.push({ child, unit: unitOf.get(child), links });
      families.set(key, family);
    }
  return Array.from(families.values());
}

// Each unit under all its heads, and a head that has none of its own just over its children
function setRows(units, families) {
  const over = new Map(units.map(unit => [unit, []])),
    under = new Map(units.map(unit => [unit, []])),
    state = new Map();
  for (const family of families) for (const child of family.children) over.get(child.unit).push({ unit: family.unit, child });
  // down from the first of a line, without going round for ever: a link back to one on the way there is dropped
  const visit = start => {
    const stack = [{ unit: start, i: 0 }];
    state.set(start, 'open');
    while (stack.length) {
      const top = stack.at(-1),
        tie = over.get(top.unit)[top.i++];
      if (!tie) {
        state.set(top.unit, 'done');
        top.unit.row = Math.max(0, ...over.get(top.unit).map(({ unit, child }) => (child.isDropped ? 0 : unit.row + 1)));
        stack.pop();
      } else if (state.get(tie.unit) === 'open') tie.child.isDropped = true;
      else if (!state.has(tie.unit)) {
        state.set(tie.unit, 'open');
        stack.push({ unit: tie.unit, i: 0 });
      }
    }
  };
  for (const unit of units) if (!state.has(unit)) visit(unit);
  for (const family of families) {
    family.children = family.children.filter(child => !child.isDropped);
    for (const { unit } of family.children) under.get(family.unit).push(unit);
  }
  for (const unit of units)
    if (over.get(unit).every(({ child }) => child.isDropped) && under.get(unit).length)
      unit.row = Math.min(...under.get(unit).map(({ row }) => row)) - 1;
}

// A tie for each family and child, in as many pieces as it passes rows
function tieRows(families) {
  const ties = [];
  for (const { unit, heads, children } of families)
    for (const { child, unit: last, links } of children) {
      let from = unit,
        by = heads;
      for (let row = unit.row + 1; row < last.row; row++) {
        const line = { members: [], row, up: [], down: [] };
        ties.push({ from, to: line, heads: by, child: null, links });
        from = line;
        by = [];
      }
      ties.push({ from, to: last, heads: by, child, links });
    }
  return ties;
}

// A first order: down from the top, each followed by all that is under it
function startOrder(units, rows) {
  const met = new Set();
  const walk = first => {
    const open = [first];
    while (open.length) {
      const unit = open.pop();
      if (met.has(unit)) continue;
      met.add(unit);
      rows[unit.row].push(unit);
      for (const { to } of unit.down.toReversed()) open.push(to);
      for (const { from } of unit.up) if (!met.has(from) && !from.up.length) open.push(from); // the other side of a marriage, near it
    }
  };
  for (const unit of units.toSorted((a, b) => a.row - b.row)) walk(unit);
}

const middle = (list, places) => list.reduce((sum, unit) => sum + places.get(unit), 0) / list.length;

// Puts each row in the order of what it is tied to, down and up by turns, and keeps the order in which the fewest lines cross
function sortRows(rows) {
  let best = rows.map(row => [...row]),
    fewest = crossings(rows);
  for (let sweep = 0; sweep < SWEEPS && fewest; sweep++) {
    const isDown = sweep % 2 === 0;
    for (const row of isDown ? rows : rows.toReversed()) {
      const other = rows[(isDown ? -1 : 1) + row[0].row],
        places = new Map(other?.map((unit, i) => [unit, i])),
        tied = unit => (isDown ? unit.up.map(({ from }) => from) : unit.down.map(({ to }) => to)),
        wanted = new Map(row.map((unit, i) => [unit, other && tied(unit).length ? middle(tied(unit), places) : i]));
      row.sort((a, b) => wanted.get(a) - wanted.get(b));
    }
    const crossed = crossings(rows);
    if (crossed < fewest) [fewest, best] = [crossed, rows.map(row => [...row])];
  }
  for (const [i, row] of best.entries()) rows[i].splice(0, Infinity, ...row);
}

/**
 * How many lines cross between the rows, as they are ordered.
 *
 * @param {TreeUnit[][]} rows
 * @returns {number}
 */
export function crossings(rows) {
  let sum = 0;
  for (const [i, row] of rows.entries()) {
    const below = new Map(rows[i + 1]?.map((unit, place) => [unit, place])),
      ends = row.flatMap(unit => unit.down.map(({ to }) => below.get(to)).sort((a, b) => a - b)),
      counts = new Int32Array(below.size + 1); // how many so far end at a place or before it, as a tree of sums
    for (const [met, end] of ends.entries()) {
      let before = 0;
      for (let at = end + 1; at > 0; at -= at & -at) before += counts[at];
      sum += met - before;
      for (let at = end + 1; at <= below.size; at += at & -at) counts[at]++;
    }
  }
  return sum;
}

// A couple stands so that each is on the side of their own parents
function turnUnit(unit, places) {
  if (unit.members.length < 2) return;
  const [left, right] = [unit.members[0], unit.members.at(-1)].map(id => places.get(unit.up.find(({ child }) => child === id)?.from)),
    here = places.get(unit);
  if ((left ?? here) > (right ?? here)) unit.members.reverse();
}
