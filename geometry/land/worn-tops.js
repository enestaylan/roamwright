/**
 * Rounds the pointed tops of a square terrain heightfield, as weather does. Where the flanks of two hills add up, or a valley
 * is cut beside a steep top, what is left between them stands up as a horn no single hill was given; `wearTops` finds those on
 * the finished heights and lowers them until no top falls away faster than is allowed.
 *
 * Only a top is worn: ground that falls away on every side. A ridge, the rim of a mesa and an even slope have one way to go that
 * is level or climbs, and are left as they are. And a top is only rounded, never levelled: a hill keeps every round cap of the
 * given size that fits under its ground as it was, so a point narrower than the cap is worn off, and a broad summit, a table or
 * a steep mountain keeps its body and its place in the view.
 *
 * ```js
 * const width = 33,
 *   heights = Float32Array.from({ length: width * width }, (_, i) => Math.max(0, 80 - 9 * Math.hypot((i % width) - 16, Math.floor(i / width) - 16)));
 * wearTops(heights, width, new Float32Array(width * width).fill(1), { spacing: 4 });
 * ```
 *
 * @level matter
 * @need mountain tops that are rounded, not needles
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

const BEARINGS = 8, // lines across a point, each looked along both ways
  TILE = 32, // points a side of the squares worn or left alone together
  RATE = 0.5, // of what stands too high, taken off in a turn
  ENOUGH = 0.02, // metres: less than this over what is allowed is let be
  LEVEL = 0.03, // metres to a metre: a crest that falls no more than this along its length is level
  SHEER = [0.95, 1.3]; // and the falls on the mean of all sides between which a horn passes into a pillar or a table with sheer walls

// The lines across a point at one reach: offsets into the grid, and how far the ground may fall along each. The fall allowed
// goes with the square of the way, as on a round top, so a line that ends a little nearer is held to a little less.
function linesAt([reach, fall, mean = Infinity], spacing, width) {
  const cells = Math.max(1, reach / spacing),
    lines = new Map();
  for (let b = 0; b < BEARINGS; b++) {
    const turn = (b / BEARINGS) * Math.PI,
      di = Math.round(Math.cos(turn) * cells),
      dj = Math.round(Math.sin(turn) * cells),
      metres = Math.hypot(di, dj) * spacing;
    if (di || dj) lines.set(dj * width + di, fall * (metres / reach) ** 2);
  }
  // what is taken off a top is taken off all of it: most in the middle, nothing any more at the reach
  const span = Math.ceil(cells),
    around = [];
  for (let dj = -span; dj <= span; dj++)
    for (let di = -span; di <= span; di++) {
      const share = 1 - (di * di + dj * dj) / (cells * cells);
      if (share > 0) around.push({ offset: dj * width + di, share: share * share });
    }
  return {
    offsets: Int32Array.from(lines.keys()),
    allowed: Float64Array.from(lines.values()),
    around: Int32Array.from(around, point => point.offset),
    shares: Float64Array.from(around, point => point.share),
    mean,
    reach,
    margin: span + 1,
  };
}

// How far the point `k` stands above what a round top may, by the line along which it falls away the least, or by all of them
// together: 0 where any line climbs, or goes on level, to one side.
function excessAt(heights, k, { offsets, allowed, mean, reach }) {
  const here = heights[k];
  let over = Infinity,
    least = Infinity,
    sum = 0;
  for (let n = 0; n < offsets.length; n++) {
    const one = here - heights[k + offsets[n]],
      other = here - heights[k - offsets[n]],
      // twice the lesser fall, where that is less than their mean: so the wear fades out towards the flank and never steps there
      fall = Math.min((one + other) / 2, 2 * one, 2 * other);
    if (!(fall > ENOUGH)) return 0;
    over = Math.min(over, fall - allowed[n]);
    least = Math.min(least, fall);
    sum += (one + other) / 2;
  }
  // a horn on a narrow crest falls little along the crest: it is worn down until it hardly stands above that crest, and no further
  const all = sum / offsets.length,
    horn = Math.min(all - mean, least - LEVEL * reach) * (1 - sstep(SHEER[0], SHEER[1], all / reach));
  return Math.max(over > ENOUGH ? over : 0, horn > ENOUGH ? horn : 0);
}

// How low each point may be worn: to the highest round cap over it that lies wholly under the ground as it was. The caps reach
// `reach` metres and fall `fall` metres there. Worked out only where it is asked for, once a point.
function capsUnder(start, width, [reach, fall], spacing) {
  const cells = reach / spacing,
    span = Math.floor(cells),
    offsets = [],
    drops = [];
  for (let dj = -span; dj <= span; dj++)
    for (let di = -span; di <= span; di++) {
      const off = (di * di + dj * dj) / (cells * cells);
      if (off <= 1) {
        offsets.push(dj * width + di);
        drops.push(fall * off);
      }
    }
  const tops = new Float64Array(start.length).fill(NaN), // the highest a cap may stand with its middle at a point
    floors = new Float64Array(start.length).fill(NaN);
  function topAt(k) {
    if (tops[k] === tops[k]) return tops[k];
    let top = Infinity;
    for (let n = 0; n < offsets.length; n++) top = Math.min(top, start[k + offsets[n]] + drops[n]);
    return (tops[k] = top);
  }
  return {
    span,
    floorAt(k) {
      if (floors[k] === floors[k]) return floors[k];
      let floor = -Infinity;
      for (let n = 0; n < offsets.length; n++) floor = Math.max(floor, topAt(k + offsets[n]) - drops[n]);
      return (floors[k] = floor);
    },
  };
}

/** How round the weather leaves a hilltop, as {@link wearTops} takes it: a mesa and a mountain steep on all sides keep their height but for their point. */
export const WORN_TOPS = Object.freeze({
  falls: Object.freeze([
    [12, 2, 5],
    [24, 6, 11],
    [48, 16, 24],
  ]),
  cap: Object.freeze([18, 8]),
});

/**
 * Round the tops of a heightfield in place.
 * @param {Float32Array | Float64Array | number[]} heights - Row-major elevations in metres, indexed by row × width + column.
 * @param {number} width - Vertices per side of the square grid.
 * @param {ArrayLike<number>} mask - One influence per vertex, 0 to 1: the wear fades out below 0.35, and 0 keeps the vertex.
 * @param {object} options - How round the tops are to be.
 * @param {number} options.spacing - Metres between vertices.
 * @param {[number, number, number?][]} [options.falls] - Metres off a top, how far the ground may have fallen there on the side that
 *   falls the least, and how far on the mean of all sides (any way, if it is not given): that is what wears a horn on a narrow crest.
 * @param {[number, number]} [options.cap] - The round cap a summit keeps: the metres it reaches from its middle, and how far it falls
 *   there. No ground is worn lower than the caps that fitted under it.
 * @param {number} [options.turns=60] - Most turns of wear; a land without pointed tops takes one.
 * @returns {number} How many turns were taken.
 */
export function wearTops(heights, width, mask, { spacing, falls = WORN_TOPS.falls, cap = WORN_TOPS.cap, turns = 60 }) {
  if (heights.length !== width * width || mask.length !== heights.length)
    throw new RangeError('height and mask grids must match the square width');
  if (!(spacing > 0) || !falls?.length || !(cap?.[0] > 0)) throw new RangeError('spacing, falls and a cap are needed');
  const reaches = falls.map(pair => linesAt(pair, spacing, width)),
    start = heights.slice(),
    caps = capsUnder(start, width, cap, spacing),
    margin = Math.max(...reaches.map(reach => reach.margin)) + 2 * caps.span,
    side = Math.ceil(width / TILE),
    loss = new Float64Array(heights.length), // what this turn takes off
    lowered = []; // and the points it takes it off
  let active = new Uint8Array(side * side).fill(1),
    turn = 0;

  // Takes `over` off a top at `k` and, less and less, off the ground about it; where two tops meet the greater loss counts.
  function wearAbout(k, over, { around, shares }) {
    for (let n = 0; n < around.length; n++) {
      const near = k + around[n],
        less = over * shares[n];
      if (!(mask[near] > 0) || less <= loss[near]) continue;
      if (loss[near] === 0) lowered.push(near);
      loss[near] = less;
    }
  }
  // Weighs every point of a tile against heights this turn has taken nothing off yet.
  function weighTile(ti, tj) {
    const iEnd = Math.min((ti + 1) * TILE, width - margin),
      jEnd = Math.min((tj + 1) * TILE, width - margin);
    for (let j = Math.max(tj * TILE, margin); j < jEnd; j++)
      for (let i = Math.max(ti * TILE, margin); i < iEnd; i++) {
        const k = j * width + i;
        if (!(mask[k] > 0)) continue;
        for (const reach of reaches) {
          const over = excessAt(heights, k, reach);
          if (!(over > 0)) continue;
          // a top down on its cap has come to rest, and wears nothing off its flanks either
          const left = heights[k] - caps.floorAt(k);
          if (left > ENOUGH) wearAbout(k, Math.min(over * RATE, left), reach);
        }
      }
  }

  while (turn < turns) {
    turn++;
    lowered.length = 0;
    for (let tile = 0; tile < active.length; tile++) if (active[tile]) weighTile(tile % side, Math.floor(tile / side));
    if (!lowered.length) break;
    // a point can only have come to stand out where something near it was lowered
    active = new Uint8Array(side * side);
    for (const k of lowered) {
      const worn = Math.max(heights[k] - loss[k], caps.floorAt(k));
      loss[k] = 0;
      if (!(worn < heights[k])) continue;
      heights[k] = worn;
      const i = k % width,
        j = Math.floor(k / width),
        iTo = Math.min(side - 1, Math.floor((i + margin) / TILE)),
        jTo = Math.min(side - 1, Math.floor((j + margin) / TILE));
      for (let tj = Math.floor(Math.max(0, j - margin) / TILE); tj <= jTo; tj++)
        for (let ti = Math.floor(Math.max(0, i - margin) / TILE); ti <= iTo; ti++) active[tj * side + ti] = 1;
    }
  }
  // eased into the ground that is kept, as the rain's wear is (erosion.js), so nothing steps where the mask fades
  for (let k = 0; k < heights.length; k++) if (heights[k] !== start[k]) heights[k] = lerp(start[k], heights[k], sstep(0, 0.35, mask[k]));
  return turn;
}
