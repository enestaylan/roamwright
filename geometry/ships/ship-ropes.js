/**
 * Round things swept along a line, for the ship kit: masts and yards that taper, ropes that hang by their own weight between the two
 * places they are made fast, line coiled down on a deck or hung in a coil on a pin, a sail bundled along its yard, casks. Plain arrays,
 * for workers and the page alike.
 *
 * ```js
 * const line = new GeometryBuilder();
 * hangRope(line, [0, 3, 0], [6, 2, 0], { radius: 0.02, colour: [0.25, 0.19, 0.1], slack: 0.05 });
 * coilDown(line, [6.4, 0, 0], { radius: 0.3, rope: 0.02, turns: 4, colour: [0.25, 0.19, 0.1] });
 * ```
 *
 * @level part
 * @need a rope that hangs between two places, or lies coiled down
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { TIMBER_MARKS, markTimber } from './ship-timber.js';

const ROPE_SPANS = 7, // the straight pieces a hanging rope is drawn in
  SHORT_SPANS = 3, // and one that hangs by no more than a hand's breadth
  ROPE_SIDES = 3,
  COIL_STEPS = 9; // the pieces one turn of a coil is drawn in

/**
 * A round body along a line of points: its skin smooth all round, a flat face at each end that is thick enough to show one.
 *
 * @param {import('../builder/builder.js').GB} builder - The builder it goes into; a timber builder has it marked with grain along it.
 * @param {number[][]} path - The points its middle runs through, two at least, metres.
 * @param {number | ((share: number, index: number) => number)} radius - Metres; a function of the share of the points passed (0 to 1)
 *   and the point's index for one that swells or tapers.
 * @param {number[] | ((share: number, index: number) => number[])} colour - Linear [r, g, b], likewise.
 * @param {object} [options]
 * @param {number} [options.sides=6] - Its faces round.
 * @param {number} [options.closed=0.03] - Ends with at least this radius, in metres, are closed.
 * @param {(share: number, index: number) => number} [options.tag] - How the wind moves it at each point, for a builder of cloth
 *   (motion/weather/cloth-wind.js): a rope sewn to a sail, or made fast to one, goes with it. It stands still without.
 */
export function sweepRound(builder, path, radius, colour, { sides = 6, closed = 0.03, tag } = {}) {
  const last = path.length - 1,
    at = (value, i) => (typeof value === 'function' ? value(i / last, i) : value);
  let up = null;
  const rings = path.map((point, i) => {
    const before = path[Math.max(0, i - 1)],
      after = path[Math.min(last, i + 1)],
      run = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
    // the frame is carried along from ring to ring, so that the skin does not twist
    up ??= Math.abs(run[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
    const side = unit(cross(up, run));
    up = unit(cross(run, side));
    const size = at(radius, i),
      normals = [],
      points = [];
    for (let k = 0; k <= sides; k++) {
      const turn = ((k % sides) / sides) * TAU,
        [c, s] = [Math.cos(turn), Math.sin(turn)],
        normal = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
      normals.push(normal);
      points.push([point[0] + normal[0] * size, point[1] + normal[1] * size, point[2] + normal[2] * size]);
    }
    return { point, run, size, normals, points, colour: at(colour, i), tag: tag?.(i / last, i) };
  });
  const long = [0, 1, 2].map(axis => Math.abs(path[last][axis] - path[0][axis])),
    { x, y, z } = TIMBER_MARKS.along,
    was = builder.tv,
    put = (ring, k, normal = ring.normals[k]) => {
      if (tag) builder.tv = ring.tag;
      builder.raw(
        ring.points[k][0],
        ring.points[k][1],
        ring.points[k][2],
        normal[0],
        normal[1],
        normal[2],
        ring.colour[0],
        ring.colour[1],
        ring.colour[2],
      );
    };
  markTimber(builder, [x, y, z][long.indexOf(Math.max(...long))]);
  for (let i = 0; i < last; i++)
    for (let k = 0; k < sides; k++) {
      const [near, far] = [rings[i], rings[i + 1]];
      put(near, k);
      put(near, k + 1);
      put(far, k + 1);
      put(near, k);
      put(far, k + 1);
      put(far, k);
    }
  for (const [ring, sign] of [
    [rings[0], -1],
    [rings[last], 1],
  ]) {
    if (ring.size < closed) continue;
    const end = ring.run.map(v => v * sign);
    for (let k = 1; k < sides - 1; k++) for (const corner of sign > 0 ? [0, k, k + 1] : [0, k + 1, k]) put(ring, corner, end);
  }
  builder.tv = was;
}

/**
 * A rope made fast at both ends, hanging between them by its weight.
 *
 * @param {import('../builder/builder.js').GB} builder - The builder of her ropes.
 * @param {number[]} from - One end, metres.
 * @param {number[]} to - The other.
 * @param {object} rope
 * @param {number} rope.radius - Metres.
 * @param {number[]} rope.colour - Linear.
 * @param {number} [rope.slack=0.02] - How far its middle hangs under the straight line, as a share of how far apart its ends are
 *   sideways: a stay set up taut has about 0.006, a brace 0.03, a line nobody hauls on 0.08. An upright rope hangs straight.
 * @param {(share: number) => number} [rope.tag] - How the wind moves it on its way from `from` (0) to `to` (1), as sweepRound's.
 */
export function hangRope(builder, from, to, { radius, colour, slack = 0.02, tag }) {
  const sag = slack * Math.hypot(to[0] - from[0], to[2] - from[2]),
    spans = sag < 0.02 ? 1 : sag < 0.06 ? SHORT_SPANS : ROPE_SPANS,
    path = [];
  for (let i = 0; i <= spans; i++) {
    const share = i / spans;
    path.push([
      from[0] + (to[0] - from[0]) * share,
      from[1] + (to[1] - from[1]) * share - sag * 4 * share * (1 - share),
      from[2] + (to[2] - from[2]) * share,
    ]);
  }
  sweepRound(builder, path, radius, colour, { sides: ROPE_SIDES, tag });
}

/**
 * A block, the wooden shell with a sheave in it that a rope is led through.
 *
 * @param {import('../builder/builder.js').GB} spar - The builder of her spars.
 * @param {number[]} at - Its middle, metres.
 * @param {number[]} toward - The point it is hauled toward: it lies along that way.
 * @param {number} size - Its length, metres.
 * @param {number[]} colour - Linear, its wood's.
 */
export function block(spar, at, toward, size, colour) {
  const way = unit([toward[0] - at[0], toward[1] - at[1], toward[2] - at[2]]),
    along = share => [0, 1, 2].map(axis => at[axis] + way[axis] * size * share);
  sweepRound(spar, [-0.5, -0.1, 0.5].map(along), (_, i) => size * [0.22, 0.38, 0.2][i], colour, { sides: 5, closed: 0 });
}

/**
 * A line coiled down flat on a deck, sailor fashion: turns laid one on another, each a little inside the last.
 *
 * @param {import('../builder/builder.js').GB} builder - The builder of her ropes.
 * @param {number[]} at - The middle of the coil on the deck, metres.
 * @param {object} shape
 * @param {number} shape.radius - Metres from its middle to its outer turn.
 * @param {number} shape.rope - The rope's own radius, metres.
 * @param {number} shape.turns - Whole turns.
 * @param {number[]} shape.colour - Linear.
 */
export function coilDown(builder, at, { radius, rope, turns, colour }) {
  const path = [],
    steps = turns * COIL_STEPS;
  for (let i = 0; i <= steps; i++) {
    const turn = (i / COIL_STEPS) * TAU,
      layer = i / COIL_STEPS,
      out = radius * (1 - 0.1 * layer * (layer % 2 < 1 ? 1 : 0.7));
    path.push([at[0] + Math.cos(turn) * out, at[1] + rope * (1 + 1.5 * layer), at[2] + Math.sin(turn) * out * 0.94]);
  }
  sweepRound(builder, path, rope, colour, { sides: 4 });
}

/**
 * The spare end of a line hung in a coil on its belaying pin: two long loops, side by side.
 *
 * @param {import('../builder/builder.js').GB} builder - The builder of her ropes.
 * @param {number[]} at - The pin's head, metres.
 * @param {number} length - How far the loops hang, metres.
 * @param {number[]} colour - Linear.
 * @param {number[]} [across=[1, 0, 0]] - The level way the loops open, a unit vector.
 */
export function coilHung(builder, at, length, colour, across = [1, 0, 0]) {
  for (const [width, drop, off] of [
    [0.085, 1, 0.012],
    [0.06, 0.82, -0.016],
  ]) {
    const path = [];
    for (let k = 0; k <= 8; k++) {
      const turn = (k / 8) * TAU,
        out = Math.sin(turn) * width * (1 - 0.35 * Math.cos(turn)),
        down = (length * drop * (1 - Math.cos(turn))) / 2;
      path.push([at[0] + across[0] * out - across[2] * off, at[1] - down, at[2] + across[2] * out + across[0] * off]);
    }
    sweepRound(builder, path, 0.014, colour, { sides: ROPE_SIDES });
  }
}

/**
 * A cask standing on its end: staves that swell to its bilge, bound with iron hoops, its head sunk under the rim.
 *
 * @param {object} parts - `deck` the timber builder, `iron` the ironwork's.
 * @param {number[]} at - The middle of its foot, metres.
 * @param {number} radius - Metres at its bilge.
 * @param {{ wood: number[], iron: number[] }} colours - Linear.
 */
export function cask(parts, at, radius, { wood, iron }) {
  const [x, y, z] = at,
    height = radius * 2.5,
    swell = share => radius * (0.8 + 0.2 * Math.sin(Math.PI * share)),
    ring = share => [x, y + height * share, z];
  sweepRound(parts.deck, [0, 0.2, 0.5, 0.8, 0.97].map(ring), (_, i) => swell([0, 0.2, 0.5, 0.8, 0.97][i]), wood, { sides: 12 });
  for (const share of [0.05, 0.26, 0.72, 0.94])
    sweepRound(parts.iron, [ring(share - 0.022), ring(share + 0.022)], () => swell(share) * 1.02, iron, { sides: 12, closed: 9 });
  sweepRound(
    parts.deck,
    [ring(0.97), ring(1)],
    () => swell(1) * 1.0,
    wood.map(v => v * 0.7),
    { sides: 12 },
  );
}
