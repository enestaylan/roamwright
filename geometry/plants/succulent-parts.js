/**
 * What a succulent is grown from: a thorn, a thick toothed leaf, a mast of flowers and a ribbed column.
 *
 * @level part
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, mixed, moved, unit } from '../../math/numbers/vectors.js';
import { direction } from './plant-parts.js';

/** How the leaves of a spiral stand, and which are left out. */
export const TURN = 2.39996, // radians from one leaf of a spiral to the next: the golden angle
  LOT = 0.5698; // a piece's number times this, its whole part left off, is its lot when pieces are left out: in no step with the spiral

/**
 * The plant with a stream of numbers of its own for its piece `k`, so that what one version leaves out changes none of the others.
 *
 * @returns {object} The plant, with another `rng`.
 */
export const pieceOf = (plant, k) => ({ ...plant, rng: mulberry32(plant.seed * 131 + k * 7919 + 17) });

/**
 * One of the plant's own greens, a little its neighbours' unlike.
 *
 * @param {{ spec: object, rng: () => number }} plant The plant that is grown: its specification (`spec`, its row of the kinds), and its stream of numbers.
 * @param {number} age 0 for the youngest, 1 for the oldest.
 * @returns {number[]} The colour, linear.
 */
export function greenOf({ spec, rng }, age) {
  const at = clamp(age, 0, 0.999) * (spec.greens.length - 1),
    k = Math.floor(at),
    own = lerp(0.88, 1.12, rng());
  return mixed(spec.greens[k], spec.greens[k + 1] ?? spec.greens[k], at - k).map(v => v * own);
}

/**
 * A thorn, one triangle.
 *
 * @param {{ shape: object, spec: object }} plant The plant that is grown: the shape it is written into, and its specification (`spec`, its row of the kinds).
 * @param {number[]} at Its root, metres. @param {number[]} way Where it points, of length 1.
 * @param {number} length Metres. @param {number} [girth=0.0011] Its thickness at the root.
 */
export const thorn = ({ shape, spec }, at, way, length, girth = 0.0011) =>
  shape.stalk([at, moved(at, way, length)], [girth, 0], { colour: spec.spineColour, tint: 0, light: 0.95 });

/**
 * One thick leaf from the heart: a gutter above, a keel below, narrowing to its spine.
 *
 * @param {object} plant The plant that is grown.
 * @param {object} plant.kept How finely it is drawn: its steps along a leaf, its sides round a stem, and whether thorns are.
 * @param {object} leaf
 * @param {number} leaf.heading Which way it goes, radians about the plant. @param {number} leaf.tilt How far it is raised.
 * @param {number} leaf.long Metres. @param {number} leaf.wide Metres. @param {number} leaf.thick Metres.
 * @param {number[]} leaf.colour Linear. @param {number} leaf.age 0 for the youngest, 1 for the oldest.
 * @param {boolean} [leaf.dry=false] A dead one, which hangs.
 */
export function sword(plant, { heading, tilt, long, wide, thick, colour, age, dry = false }) {
  const { shape, spec, rng, kept } = plant,
    part = shape.newPart(),
    side = [Math.cos(heading), 0, -Math.sin(heading)],
    curl = dry ? -0.06 : spec.curl * lerp(0.6, 1.2, rng()),
    foot = Math.min(0.03, spec.leaf[2] * 1.5) + (1 - age) * thick * 1.6, // a thin leaf has no keel that would reach the ground from higher up
    pointAt = t => {
      const p = moved([Math.sin(heading) * 0.02, foot, Math.cos(heading) * 0.02], direction(heading, tilt), long * t);
      p[1] = Math.max(p[1] + curl * long * t * t, 0.012 + thick * 0.35 * (1 - t));
      return p;
    },
    widthAt = t => wide * (t < 0.42 ? lerp(0.72, 1, Math.sin((t / 0.42) * Math.PI * 0.5)) : Math.max(0, 1 - ((t - 0.42) / 0.58) ** 1.7)),
    wayAt = t => unit(pointAt(Math.min(1, t + 0.04)).map((v, i) => v - pointAt(Math.max(0, t - 0.04))[i])),
    lightAt = t => (dry ? 0.4 : lerp(lerp(0.2, 0.3, age), 0.94 - 0.16 * age, Math.min(1, t * 1.3))),
    ring = t => {
      const at = pointAt(t),
        w = widthAt(t),
        over = unit(cross(wayAt(t), side)), // the way its upper face looks
        lift = w * 0.42 * (1 - 0.5 * t), // its edges stand over its middle
        keel = thick * (1 - 0.75 * t),
        put = (p, n, light) => shape.vertex(p, unit(n), colour, { tint: spec.tint, part, light }),
        edge = s =>
          put(
            [0, 1, 2].map(i => at[i] + side[i] * s * w + over[i] * lift),
            [0, 1, 2].map(i => over[i] * 0.75 + side[i] * s * 0.7),
            Math.min(0.97, lightAt(t) + 0.08),
          );
      return [
        edge(-1),
        put(at, over, lightAt(t) - 0.05),
        edge(1),
        put(moved(at, over, -keel), [-over[0], -over[1] - 0.2, -over[2]], lightAt(t) * 0.55),
      ];
    },
    solid = kept.steps > 1,
    steps = kept.steps;
  let last = ring(0.02);
  for (let k = 1; k <= steps; k++) {
    if (k === steps) {
      const at = pointAt(1),
        tip = shape.vertex(at, unit(cross(wayAt(1), side)), dry ? colour : mixed(colour, spec.spineColour, 0.4), {
          tint: spec.tint,
          part,
          light: lightAt(1),
        });
      for (let j = 0; j < (solid ? 4 : 2); j++) shape.triangle(last[j], last[(j + 1) % 4], tip);
      if (kept.fine && !dry && spec.spines) thorn(plant, moved(at, wayAt(1), -0.004), wayAt(1), spec.spines * 1.4, 0.0028);
      break;
    }
    const now = ring((k / steps) ** 0.85);
    for (let j = 0; j < (kept.fine ? 4 : 2); j++) {
      const next = (j + 1) % 4;
      shape.triangle(last[j], last[next], now[next]);
      shape.triangle(last[j], now[next], now[j]);
    }
    last = now;
  }
  if (!kept.fine || dry || !spec.teeth) return;
  // hooked teeth down both edges
  for (let k = 0; k < spec.teeth; k++) {
    const t = 0.16 + (0.74 * k) / spec.teeth,
      at = pointAt(t),
      over = unit(cross(wayAt(t), side)),
      w = widthAt(t);
    for (const s of [-1, 1])
      thorn(
        plant,
        [0, 1, 2].map(i => at[i] + side[i] * s * w * 0.985 + over[i] * w * 0.42 * (1 - 0.5 * t)),
        unit([0, 1, 2].map(i => side[i] * s - wayAt(t)[i] * 0.5)),
        spec.spines * 0.55,
        0.0022,
      );
  }
}
/**
 * The flower mast from a rosette's heart: a spike of hanging tubes, or level heads on branches.
 *
 * @param {object} plant The plant that is grown; its kind's row says how high the mast is and what it bears.
 * @param {object} plant.kept How finely it is drawn: its steps along a leaf, its sides round a stem, and whether thorns are.
 * @returns {void}
 */
export function mast(plant) {
  const { shape, spec, rng, kept } = plant,
    { high, girth, from, branches, florets, floret, colour } = spec.mast,
    lean = rng() * TAU,
    stem = greenOf(plant, 0.5),
    pointAt = t => [Math.sin(lean) * high * 0.05 * t * t, high * t - 0.05, Math.cos(lean) * high * 0.05 * t * t],
    tube = (at, way, long, light) =>
      shape.stalk([at, moved(at, way, long * 0.55), moved(at, way, long)], [long * 0.1, long * 0.15 * kept.broad, long * 0.08], {
        colour: colour.map(v => v * lerp(0.8, 1.18, rng())),
        tint: 0,
        light,
      });
  shape.stalk([pointAt(0), pointAt(0.4), pointAt(0.75), pointAt(1)], [girth, girth * 0.85, girth * 0.55, girth * 0.15], {
    colour: stem,
    tint: spec.tint,
    light: [0.35, 0.9],
  });
  if (!branches) {
    if (!kept.fine)
      return shape.stalk([pointAt(from), pointAt(lerp(from, 1, 0.25)), pointAt(1)], [floret * 0.4, floret * 0.62, 0], {
        colour: colour.map(v => v * 0.8),
        tint: 0,
        light: 0.85,
      });
    for (let k = 0; k < florets; k++) {
      const t = k / florets;
      // the lowest are open and hang, the highest still stand in bud
      tube(pointAt(lerp(from, 0.995, t)), direction(k * TURN, lerp(2.5, 0.35, t)), floret * lerp(1, 0.45, t), 0.72 + 0.24 * t);
    }
    return;
  }
  for (let k = 0; k < branches; k++) {
    const t = k / (branches - 1),
      at = pointAt(lerp(from, 0.97, t)),
      out = high * lerp(0.15, 0.035, t ** 1.3),
      heading = k * TURN,
      way = direction(heading, 1.12 - 0.4 * t),
      bent = moved(at, way, out * 0.6),
      end = [bent[0] + Math.sin(heading) * out * 0.3, bent[1] + out * 0.28, bent[2] + Math.cos(heading) * out * 0.3];
    shape.stalk([at, bent, end], [girth * 0.26, girth * 0.2, girth * 0.12], { colour: stem, tint: spec.tint, light: 0.8 });
    if (!kept.fine) {
      const wide = out * 0.3 + floret * 0.5;
      shape.stalk(
        [moved(end, [0, 1, 0], -0.02), moved(end, [0, 1, 0], 0.05), moved(end, [0, 1, 0], 0.11)],
        [wide * 0.5, wide, wide * 0.3],
        {
          colour,
          tint: 0,
          light: 0.85,
        },
      );
      continue;
    }
    for (let j = 0; j < florets; j++) {
      const r = Math.sqrt((j + 0.5) / florets) * (out * 0.3 + 0.03),
        a = j * TURN;
      const rim = [end[0] + Math.cos(a) * r, end[1] - r * 0.2, end[2] + Math.sin(a) * r];
      shape.stalk([end, rim], [girth * 0.05, girth * 0.04], { colour: stem, tint: spec.tint, light: 0.8 });
      tube(rim, direction(Math.PI / 2 - a, 0.35 * (r / (out * 0.3 + 0.03))), floret, 0.9);
    }
  }
}

/**
 * A body along `path`, half as thick at each of its points as `radii` say, with `ribs` round it: closed at its end. Close by every
 * rib has its crest and its furrow, the furrow in the shade; far off it is a plain rounded post.
 *
 * @param {object} plant The plant that is grown.
 * @param {object} plant.kept How finely it is drawn: its steps along a leaf, its sides round a stem, and whether thorns are.
 * @param {object} body
 * @param {number[][]} body.path Its middle line, metres. @param {number[]} body.radii Metres at each point of it.
 * @param {number[]} body.colour Linear. @param {number[][] | null} [body.colours=null] One for each point in its place.
 * @param {number[]} body.light How light it lies at each point, 0 to 1.
 * @param {number} [body.spineRows=0] Rows of thorns along each rib. @param {number} [body.spineLength] Metres; as its kind has them.
 */
export function ribbed(plant, { path, radii, colour, colours = null, light, spineRows = 0, spineLength = plant.spec.spines }) {
  const { shape, spec, rng, kept } = plant,
    part = shape.newPart(),
    around = kept.fine ? spec.ribs * 2 : kept.round === 4 ? 3 : 4,
    twist = rng() * TAU,
    last = path.length - 1,
    wayAt = k => unit(path[Math.min(last, k + 1)].map((v, i) => v - path[Math.max(0, k - 1)][i])),
    ringAt = k => {
      const way = wayAt(k),
        side = unit(cross(Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], way)),
        over = cross(way, side),
        run = Math.hypot(...path[Math.min(last, k + 1)].map((v, i) => v - path[Math.max(0, k - 1)][i])) || 1,
        slope = (radii[Math.max(0, k - 1)] - radii[Math.min(last, k + 1)]) / run; // how much it closes toward its end
      return Array.from({ length: around }, (_, j) => {
        const a = twist + (j / around) * TAU,
          furrow = kept.fine && j % 2,
          r = radii[k] * (furrow ? 1 - spec.deep : 1),
          out = [0, 1, 2].map(i => side[i] * Math.cos(a) + over[i] * Math.sin(a));
        return {
          at: moved(path[k], out, r),
          out,
          vertex: shape.vertex(moved(path[k], out, r), unit(out.map((v, i) => v + way[i] * slope)), colours?.[k] ?? colour, {
            tint: spec.tint,
            part,
            light: clamp(light[k] * (furrow ? 0.55 : 1), 0.02, 0.97),
          }),
        };
      });
    };
  let ring = ringAt(0);
  for (let k = 1; k <= last; k++) {
    if (k === last) {
      const tip = shape.vertex(path[last], wayAt(last), colours?.[last] ?? colour, { tint: spec.tint, part, light: light[last] });
      for (let j = 0; j < around; j++) shape.triangle(ring[j].vertex, ring[(j + 1) % around].vertex, tip);
      break;
    }
    const now = ringAt(k);
    for (let j = 0; j < around; j++) {
      const next = (j + 1) % around;
      shape.triangle(ring[j].vertex, ring[next].vertex, now[next].vertex);
      shape.triangle(ring[j].vertex, now[next].vertex, now[j].vertex);
    }
    if (kept.fine && spineLength)
      for (let j = 0; j < around; j += 2)
        for (let row = 0; row < spineRows; row++) {
          const at = mixed(ring[j].at, now[j].at, (row + 0.5) / spineRows),
            way = wayAt(k);
          for (const s of [-1, 1])
            thorn(
              plant,
              at,
              unit([0, 1, 2].map(i => now[j].out[i] + way[i] * (rng() - 0.3) * 0.8 + cross(way, now[j].out)[i] * s * 0.7)),
              spineLength * lerp(0.7, 1.2, rng()),
              0.0009,
            );
        }
    ring = now;
  }
}
