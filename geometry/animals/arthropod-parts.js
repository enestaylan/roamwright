/**
 * What animals in a shell are made of: legs in three links that a foot can hold to the ground, plates, eyes, feelers and hairs, laid
 * down by a HideBuilder with both ways of moving them (`limb` for a crowd's shader, `bone` for a skeleton of its own).
 *
 * A row's body is one long with its feet on y = 0, its head to +z. A leg at rest is { hip, knee, ankle, toe, phase, side, pair }.
 *
 * ```js
 * const body = new HideBuilder();
 * chain(body, [[0.04, 0.2, 0.3], [0.1, 0.3, 0.45], [0.12, 0.26, 0.6]], [0.008, 0.005, 0.002], { color: [0.05, 0.03, 0.02] }); // a feeler
 * beadEyes(body, [[0.05, 0.2, 0.32, 0.015]]); // on both sides
 * ```
 *
 * @level part
 * @need the legs, feelers, eyes and hairs of an animal in a shell
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { mixed, unit } from '../../math/numbers/vectors.js';

import { shade } from './hide-colours.js';
import { HIDE, PUPIL } from './hide-tags.js';

/**
 * Legs from what a row says of each pair: `[hip x, hip y, hip z, way out (degrees from ahead), reach, knee's share of it, knee's
 * height, ankle's share, ankle's height]`. Neighbours and opposites step in turn, the pairs a little after one another from the
 * back forward, as a spider's alternating fours and an insect's threes do.
 *
 * @param {number} [lag=0.04] How much later in the stride each pair steps than the one behind it.
 * @returns {object[]} The legs, for a body's builder and for `legsMotion` of `rendering/bodies/crowd-motion.js`.
 */
export function legsOf(pairs, lag = 0.04) {
  const legs = [];
  for (const side of [-1, 1])
    pairs.forEach(([x, y, z, way, reach, kneeAt, kneeUp, ankleAt, ankleUp], pair) => {
      const a = (way * Math.PI) / 180,
        out = (share, up) => [side * (x + Math.sin(a) * reach * share), up, z + Math.cos(a) * reach * share];
      legs.push({
        side,
        pair,
        name: 'leg' + (side < 0 ? 'L' : 'R') + pair,
        hip: [side * x, y, z],
        knee: out(kneeAt, kneeUp),
        ankle: out(ankleAt, ankleUp),
        toe: out(1, 0),
        phase: (((pair + (side > 0 ? 1 : 0)) % 2) * 0.5 + (pairs.length - 1 - pair) * lag) % 1,
      });
    });
  return legs;
}

const along = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/**
 * One link of a limb: thin at its joints, fullest where `full` says, with hairs or spines standing on it.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The body being built.
 * @param {number[]} from Where it begins.
 * @param {number[]} to Where it ends.
 * @param {number[]} radii Its radius at the beginning, at its fullest and at the end.
 * @param {object} o
 * @param {number} o.sides Points round it.
 * @param {number[]} o.color Linear colour.
 * @param {number[]} o.hide Its chart (`geometry/animals/hide-tags.js`).
 * @param {number[]} o.bones The bones it follows.
 * @param {number} o.hair How long a hair is.
 * @param {number[]} o.hairColor Its linear colour.
 * @param {number} o.bend How far it bows out between its ends.
 * @param {number} [o.hairWidth] How thick a hair is at its root, 0.034 of its length unless given.
 * @param {number} [o.hairLay=0.75] How far the hairs lie down along the limb, 0 standing to 1 flat.
 * @param {number} o.seed Which hairs.
 * @param {number} o.steps Pieces along it.
 */
function link(
  builder,
  from,
  to,
  [rootRadius, fullRadius, tipRadius],
  {
    sides,
    color,
    hide,
    full = 0.45,
    bones,
    limb,
    hairs = 0,
    hair = 0.05,
    hairWidth = hair * 0.034,
    hairLay = 0.75,
    hairColor,
    bend = 0,
    seed = 0,
    steps = 3,
  },
) {
  const length = along(from, to),
    way = unit(to.map((v, k) => v - from[k])),
    up = Math.abs(way[1]) > 0.92 ? [0, 0, 1] : [0, 1, 0],
    arch = u => bend * length * Math.sin(Math.PI * u),
    at = u => {
      const p = mixed(from, to, u);
      return [p[0], p[1] + arch(u), p[2]];
    };
  builder.loft(
    [
      [...at(0), rootRadius * 0.75],
      [...at(0.06), rootRadius],
      [...at(full), fullRadius],
      [...at(0.92), tipRadius * 1.08],
      [...at(1), tipRadius * 0.8],
    ].map(s => [...s, s[3], s[3]]),
    { sides, steps, up, color: (u, a) => color(u, a), hide: () => hide, bones: () => [bones, 0, 1], limb },
  );
  const stand = Math.sqrt(Math.max(0.04, 1 - hairLay * hairLay * 0.55));
  for (let i = 0; i < hairs; i++) {
    const u = 0.06 + (0.88 * (i + 0.5)) / hairs,
      a = i * 2.39996 + seed,
      side = unit([way[2], 0, -way[0]]),
      top = [side[1] * way[2] - side[2] * way[1], side[2] * way[0] - side[0] * way[2], side[0] * way[1] - side[1] * way[0]],
      out = [0, 1, 2].map(k => side[k] * Math.cos(a) + top[k] * Math.sin(a)),
      p = at(u),
      r = u < full ? lerp(rootRadius, fullRadius, u / full) : lerp(fullRadius, tipRadius, (u - full) / (1 - full)),
      base = p.map((v, k) => v + out[k] * r * 0.82),
      // mix of fine coat hairs lying close and occasional longer standing sensory bristles
      own = (i * 0.618 + seed * 0.37) % 1,
      sensory = own > 0.82 ? 1.35 : 0.6 + 0.55 * own,
      tilt = own > 0.82 ? 0.78 : stand,
      lay = own > 0.82 ? 0.65 : hairLay,
      tip = base.map((v, k) => v + (out[k] * tilt + way[k] * lay) * hair * sensory);
    builder.bristle(base, tip, hairWidth * (own > 0.82 ? 1.1 : 0.85), shade(hairColor, 0.82 + 0.36 * own), { bones: [bones, 0, 1], limb });
  }
}

/**
 * The walking legs.
 * @param {HideBuilder} builder
 * @param {ReturnType<typeof legsOf>} legs
 * @param {object} look `radii`: a triple for each link; `color(leg, link, u, a)`; `hairs` to each link and their length `hair`.
 * @param {(leg: object, link: number) => number} [boneOf] The bone of a link, for a body on a skeleton.
 * @param {(leg: object, link: number) => boolean} [has] Which links are there (a cut leg ends at its stump).
 */
export function walkingLegs(builder, legs, look, boneOf = () => 0, has = () => true) {
  const {
    radii,
    color,
    sides = 7,
    steps = 3,
    hairs = 0,
    hair,
    hairWidth,
    hairLay,
    hairColor,
    hide = [60, 0.6, HIDE.chitin, 0.5],
    claws = 0,
  } = look;
  legs.forEach((leg, i) => {
    const points = [leg.hip, leg.knee, leg.ankle, leg.toe];
    for (let k = 0; k < 3; k++) {
      if (!has(leg, k)) break;
      const grown = look.pairs?.[leg.pair] ?? 1,
        limb = i * 4 + k + 1;
      link(
        builder,
        points[k],
        points[k + 1],
        radii[k].map(r => r * grown),
        {
          sides,
          steps,
          hide,
          hairs: k === 2 ? Math.ceil(hairs * 0.6) : hairs,
          hair,
          hairWidth,
          hairLay,
          hairColor,
          seed: i * 1.7 + k,
          full: k === 0 ? 0.35 : 0.3,
          bend: look.bend?.[k] ?? 0,
          color: (u, a) => color(leg, k, u, a),
          bones: boneOf(leg, k),
          limb,
        },
      );
      if (claws && k === 2) {
        const [x, , z] = leg.toe,
          ahead = unit([x - leg.ankle[0], 0, z - leg.ankle[2]]);
        for (const s of [-0.35, 0.35])
          builder.bristle(
            [x - ahead[0] * claws * 0.5, claws * 0.35, z - ahead[2] * claws * 0.5],
            [x + (ahead[0] - ahead[2] * s) * claws, 0, z + (ahead[2] + ahead[0] * s) * claws],
            claws * 0.2,
            shade(color(leg, 2, 1, 0), 0.4),
            { bones: [boneOf(leg, 2), 0, 1], limb },
          );
      }
    }
  });
}

/**
 * A chain of links from `points` with a radius at each: a palp, a feeler.
 *
 * @param {import('./hide-builder.js').HideBuilder} b The body being built.
 * @param {number[][]} points Where it runs, [x, y, z] each.
 * @param {number[]} radii The radius at each point.
 * @param {object} o
 * @param {number} o.sides Points round it.
 * @param {number} o.steps Pieces along it.
 * @param {number[]} o.color Linear colour.
 * @param {number[]} o.hide Its chart (`geometry/animals/hide-tags.js`).
 * @param {number} o.limb The number a shader moves it by.
 * @param {number} o.bone The bone it follows.
 * @param {number} o.round How high and deep it is, as a share of its breadth.
 */
export function chain(
  b,
  points,
  radii,
  { sides = 6, steps = 2, color, hide = [60, 0.5, HIDE.chitin, 0.5], limb = 0, bone = 0, round = 1 },
) {
  b.loft(
    points.map((p, i) => [...p, radii[i], radii[i] * round, radii[i] * round]),
    {
      sides,
      steps,
      up: [0, 1, 0.001],
      color: (u, a, at, n) => (typeof color === 'function' ? color(u, a, at, n) : color),
      hide: () => hide,
      bones: () => [bone, 0, 1],
      limb,
    },
  );
}

/**
 * Small round eyes: `[x, y, z, r]` on the right, mirrored. They are dark and wet.
 *
 * @param {import('./hide-builder.js').HideBuilder} b The body being built.
 * @param {number[][]} eyes The eyes, as above.
 * @param {object} [o]
 * @param {number[]} o.color Linear colour.
 * @param {number} o.sides Points round it.
 * @param {number} o.rings Points from pole to pole.
 * @param {number} o.pupil A `PUPIL`.
 * @param {number} o.bone The bone it follows.
 */
export function beadEyes(b, eyes, { color = [0.012, 0.01, 0.01], sides = 8, rings = 4, pupil = PUPIL.bead, bone = 0 } = {}) {
  for (const [x, y, z, r, way = [0.4, 0.5, 0.8]] of eyes)
    for (const side of x ? [-1, 1] : [1])
      b.eye({
        at: [x * side, y, z],
        r,
        face: unit([way[0] * side, way[1], way[2]]),
        iris: color,
        pupil,
        sides,
        rings,
        bones: [bone, 0, 1],
      });
}

/**
 * Hairs over a rounded body: `count` of them on an ellipsoid at `at` of half-sizes `r`, leaning back.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The body being built.
 * @param {number[]} at The middle of the ellipsoid.
 * @param {number[]} r Its three half-sizes.
 * @param {object} [options]
 * @param {number} options.count How many hairs.
 * @param {number} options.length How long a hair is.
 * @param {number[]} options.color Linear colour.
 * @param {number} options.bone The bone it follows.
 * @param {number} options.limb The number a shader moves it by.
 * @param {number} options.under How far down the sides they grow.
 * @param {number} [options.width] How thick a hair is at its root, 0.03 of its length unless given.
 */
export function pelt(builder, at, r, { count, length, color, bone = 0, limb = 0, back = 0.8, under = -0.3, width = length * 0.03 }) {
  for (let i = 0; i < count; i++) {
    const y = lerp(under, 0.98, (i + 0.5) / count),
      a = i * 2.39996,
      s = Math.sqrt(Math.max(0, 1 - y * y)),
      n = [Math.cos(a) * s, y, Math.sin(a) * s],
      base = n.map((v, k) => at[k] + v * r[k] * 0.97),
      out = unit(n.map((v, k) => v / r[k])),
      own = (i * 0.618) % 1,
      size = length * (0.55 + 0.85 * own);
    builder.bristle(
      base,
      [base[0] + out[0] * size, base[1] + out[1] * size, base[2] + out[2] * size - back * size],
      width,
      shade(color, 0.84 + 0.32 * own),
      {
        bones: [bone, 0, 1],
        limb,
      },
    );
  }
}
