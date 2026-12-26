/**
 * A town plan's blocks: the ground its streets, squares and kept ground (canal reserves among it) enclose, its lanes running
 * through them, each with the one or two alignments its houses take. A block's frontages are the legs of the streets and
 * canals along its edge; those that run within a few degrees of its longest are squared to it, the next longest group to its
 * own, so a block reads as one or two grids, its lanes winding between squared houses, not as many plots each turned to its
 * own way. Worker-safe.
 *
 * @level place
 * @module
 */

import { FREE, HOUSE, LANE } from './town-plan.js';

const QUARTER = Math.PI / 2;
const SAMPLE = 2; // metres between the points a frontage is sampled at along its leg
const REACH = 2; // metres out past a way's edge where a frontage's block is read

/**
 * The turn between two alignments, each an angle taken modulo a quarter turn, in [0, pi/4].
 *
 * @param {number} b As `a`: radians.
 * @returns {number} Radians.
 */
export function alignmentGap(a, b) {
  const d = Math.abs(a - b) % QUARTER;
  return Math.min(d, QUARTER - d);
}

/**
 * A direction's alignment: its angle taken modulo a quarter turn, in [0, pi/2).
 *
 * @param {number} du How far it goes along the plan's first axis; `dv` along its second.
 * @param {number} dv
 * @returns {number} Radians.
 */
export const alignmentOf = (du, dv) => ((Math.atan2(dv, du) % QUARTER) + QUARTER) % QUARTER;

// Labels every free, built or lane cell of the plan by the block it lies in (4-connected), -1 for streets, squares and kept
// ground.
function labelBlocks(plan) {
  const { nu: columns, nv: rows, cells } = plan,
    label = new Int32Array(columns * rows).fill(-1),
    queue = new Int32Array(columns * rows),
    seeds = [],
    sizes = [];
  const open = i => (cells[i] === FREE || cells[i] === HOUSE || cells[i] === LANE) && label[i] < 0;
  for (let start = 0; start < columns * rows; start++) {
    if (!open(start)) continue;
    const id = seeds.length;
    seeds.push(start);
    label[start] = id;
    let head = 0,
      tail = 0;
    queue[tail++] = start;
    const visit = j => {
      if (!open(j)) return;
      label[j] = id;
      queue[tail++] = j;
    };
    while (head < tail) {
      const i = queue[head++],
        u = i % columns;
      if (u > 0) visit(i - 1);
      if (u + 1 < columns) visit(i + 1);
      if (i >= columns) visit(i - columns);
      if (i + columns < columns * rows) visit(i + columns);
    }
    sizes.push(tail);
  }
  return { label, seeds, sizes };
}

/**
 * Finds a plan's blocks and their alignments.
 * @param {object} plan - Town plan from `layTown` (`nu`, `nv`, `cells`, `index`, `p.half`).
 * @param {Array<{ pts: number[][], w: number }>} ways - The ways that bound blocks: streets and canals at their full
 *   reserved width.
 * @param {number} [tolerance=0.21] - Radians a frontage may run off a block's alignment and still be squared to it; the
 *   caller may give a wider one for a lane (`alignment`'s third argument).
 * @returns {{ blockAt: (u: number, v: number) => number, sideBlock: (pts: number[][], i: number, side: number, half: number, s: number) => number, alignment: (block: number, along: number, within?: number) => number, main: (block: number) => (number|null), size: (block: number) => number, seedOf: (block: number) => number[] }}
 *   blockAt: the block a point lies in, or -1; sideBlock: the block beside leg `i` of a way, on `side` (+1 left of its run,
 *   -1 right), `s` metres along it; alignment: the alignment a frontage of the block running at `along` takes (the block's
 *   own within tolerance, else the town's); main: the block's alignment from its longest frontage, or null with none; size: its square metres; seedOf:
 *   a cell of the block, (u, v).
 */
export function townBlocks(plan, ways, tolerance = 0.21) {
  const { label, seeds, sizes } = labelBlocks(plan),
    { nu: columns } = plan,
    half = plan.p.half;
  const blockAt = (u, v) => {
    const i = plan.index(u, v);
    return i < 0 ? -1 : label[i];
  };
  const sideBlock = (pts, i, side, w, s) => {
    const [u0, v0] = pts[i],
      [u1, v1] = pts[i + 1],
      len = Math.hypot(u1 - u0, v1 - v0),
      tu = (u1 - u0) / len,
      tv = (v1 - v0) / len,
      out = w / 2 + REACH;
    return blockAt(u0 + tu * s - tv * side * out, v0 + tv * s + tu * side * out);
  };
  // each block's frontage legs: how long each runs along it, at what alignment
  const legs = new Map();
  for (const way of ways)
    for (let i = 0; i + 1 < way.pts.length; i++) {
      const [u0, v0] = way.pts[i],
        [u1, v1] = way.pts[i + 1],
        len = Math.hypot(u1 - u0, v1 - v0);
      if (len < 0.01) continue;
      const along = alignmentOf(u1 - u0, v1 - v0);
      for (const side of [-1, 1])
        for (let s = SAMPLE / 2; s < len; s += SAMPLE) {
          const block = sideBlock(way.pts, i, side, way.w, s);
          if (block < 0) continue;
          let list = legs.get(block);
          if (!list) legs.set(block, (list = new Map()));
          const key = `${ways.indexOf(way)}:${i}:${side}`;
          const leg = list.get(key);
          if (leg) leg.len += SAMPLE;
          else list.set(key, { along, len: SAMPLE });
        }
    }
  // The town's alignments, so the blocks either side of a street take the same: each frontage leg, longest first, joins
  // the first alignment within the tolerance of it or begins its own.
  const all = [...legs.values()].flatMap(list => [...list.values()]).sort((a, b) => b.len - a.len),
    town = [];
  const snap = along => town.find(a => alignmentGap(a, along) <= tolerance) ?? along;
  for (const leg of all) if (!town.some(a => alignmentGap(a, leg.along) <= tolerance)) town.push(leg.along);
  // a block's alignments: its longest frontage's, then the longest of those off it, each as the town has it
  const anchors = new Map();
  for (const [block, list] of legs) {
    const length = new Map();
    for (const leg of list.values()) {
      const a = snap(leg.along);
      length.set(a, (length.get(a) ?? 0) + leg.len);
    }
    anchors.set(
      block,
      [...length]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 2)
        .map(([a]) => a),
    );
  }
  return {
    blockAt,
    sideBlock,
    alignment(block, along, within = tolerance) {
      for (const a of anchors.get(block) ?? []) if (alignmentGap(a, along) <= within) return a;
      return snap(along);
    },
    main: block => anchors.get(block)?.[0] ?? null,
    size: block => sizes[block] ?? 0,
    seedOf: block => [(seeds[block] % columns) + 0.5 - half, Math.floor(seeds[block] / columns) + 0.5],
  };
}
