/**
 * What grows and is not straight: a limb that bends and thins from its foot to its tip, and a bole whose girth is not round. Roots, boughs,
 * stalks and driftwood are written with them, and so are a tooth, a peg or a rope.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bentLine, limb } from 'roamwright/geometry/props/limb.js';
 *
 * const wood = new GeometryBuilder(),
 *   chance = () => 0.5;
 * limb(wood, bentLine(chance, { long: 2, steps: 5, rise: 0.6 }), { thick: 0.12, chance }, [0.2, 0.14, 0.09]);
 * ```
 *
 * @level part
 * @need a branch, a tooth, a tusk or a rope along a line of my own
 * @module
 */
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { sweepTube } from '../shapes/swept-tube.js';
import { within } from './craft.js';
import { weld, writeShared } from './shared-corners.js';

const LIGHT = 0.14, // how much brighter or darker one stretch of bark is than another
  THIN = 0.12, // metres across: a thinner limb has fewer sides
  SIDES = [
    [7, 5],
    [5, 3],
    [4, 3],
  ]; // of a stout limb and of a thin one: near, across a clearing, far

/**
 * How many sides a limb needs to look round.
 *
 * @param {number} thick Metres across its foot.
 * @param {number} [detail=0] 0 near, 1 across a clearing, 2 far.
 * @returns {number} Three or more.
 */
export const limbSides = (thick, detail = 0) => SIDES[detail][thick < THIN ? 1 : 0];

/**
 * A line that bends as growing things do, each stretch turning a little more or a little back.
 *
 * @param {() => number} chance A stream in [0, 1).
 * @param {object} shape
 * @param {number} shape.long Metres.
 * @param {number} shape.steps How many stretches.
 * @param {number} [shape.curl=0.5] How far it strays, radians in all.
 * @param {number} [shape.rise=0] How far it turns up on its way (y), radians; down where it is under nought.
 * @param {number[]} [shape.from=[0, 0, 0]] Where it begins.
 * @param {number} [shape.yaw=0] Which way it sets out, radians from +z towards +x.
 * @param {number} [shape.pitch=0] And how steeply up.
 * @returns {number[][]} Its points, `steps + 1` of them.
 */
export function bentLine(chance, { long, steps, curl = 0.5, rise = 0, from = [0, 0, 0], yaw = 0, pitch = 0 }) {
  const points = [from],
    stretch = long / steps;
  let [x, y, z] = from,
    turn = 0;
  for (let i = 0; i < steps; i++) {
    turn = turn * 0.4 + ((chance() - 0.5) * 2 * curl) / Math.sqrt(steps);
    yaw += turn;
    pitch += rise / steps + ((chance() - 0.5) * curl) / steps;
    x += Math.sin(yaw) * Math.cos(pitch) * stretch;
    y += Math.sin(pitch) * stretch;
    z += Math.cos(yaw) * Math.cos(pitch) * stretch;
    points.push([x, y, z]);
  }
  return points;
}

/**
 * Lays a limb along a line: round, thinning to its tip, its bark lighter here and darker there. The tip is closed.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][]} points `[x, y, z]` from its foot to its tip.
 * @param {object} shape
 * @param {number} shape.thick Metres across at its foot.
 * @param {number} [shape.tip=0] How thick it still is where it ends, a share of that: over nought it has been broken off there.
 * @param {number} [shape.sides] Faces round it; `limbSides` if not said.
 * @param {() => number} shape.chance A stream in [0, 1), for its bark.
 * @param {number[]} color Linear colour.
 */
export function limb(builder, points, { thick, tip = 0, sides = limbSides(thick), chance }, color) {
  const last = points.length - 1,
    broken = tip > 0.02,
    line = broken ? [...points, points[last].map((value, k) => value + (value - points[last - 1][k]) * 0.04)] : points,
    girth = (_, i) => (i > last || (i === last && !broken) ? 0 : (thick / 2) * lerp(1, tip, (i / last) ** 0.8));
  weld(builder, sheet =>
    sweepTube(Object.assign(sheet, { ox: 0, oy: 0, oz: 0 }), line, {
      sides,
      radius: girth,
      color,
      shade: () => 1 - LIGHT + 2 * LIGHT * chance(),
    }),
  );
}

/**
 * A wall of rings one over another, closed round, its light worked out from its own shape: a trunk with its flutes, a torn stub.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of its stuff.
 * @param {number[][][]} rings Rings of `[x, y, z, brightness (1)]` from the lowest up, each with as many points, going from +z towards +x.
 * @param {number[]} color Linear colour.
 */
export function ringed(builder, rings, color) {
  const sides = rings[0].length,
    at = (ring, i) => rings[ring][(i + sides) % sides],
    less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    corners = rings.flatMap((ring, r) =>
      ring.map(([x, y, z, bright = 1], i) => {
        const round = less(at(r, i + 1), at(r, i - 1)),
          up = less(at(Math.min(r + 1, rings.length - 1), i), at(Math.max(r - 1, 0), i)),
          n = [round[1] * up[2] - round[2] * up[1], round[2] * up[0] - round[0] * up[2], round[0] * up[1] - round[1] * up[0]],
          long = Math.hypot(...n);
        return long > 1e-12 ? [x, y, z, n[0] / long, n[1] / long, n[2] / long, bright] : [x, y, z, 0, 1, 0, bright];
      }),
    ),
    triangles = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < sides; i++) {
      const a = r * sides + i,
        b = r * sides + ((i + 1) % sides);
      triangles.push(a, b, b + sides, a, b + sides, a + sides);
    }
  writeShared(builder, corners, triangles, color);
}

/**
 * An outline that strays from round as what grows does: a few broad swells, one within another.
 *
 * @param {() => number} chance A stream in [0, 1); six are drawn.
 * @param {number} [most=0.12] How far it strays, a share of the radius.
 * @param {number} [swells=3] How many swells go round it at the least.
 * @returns {(angle: number) => number} About 1.
 */
export function unround(chance, most = 0.12, swells = 3) {
  const waves = [0, 1, 2].map(i => [swells + i * 2, chance() * TAU, (most * (0.6 + 0.4 * chance())) / (i + 1.4)]);
  return angle => waves.reduce((sum, [many, turn, size]) => sum + Math.sin(angle * many + turn) * size, 1);
}

/**
 * Writes what is shaped of rings as it comes to lie: its lowest place on the ground, whichever way it was turned.
 *
 * @param {object} into As `within` takes it.
 * @param {string} stuff As `within` takes it.
 * @param {{ at?: import('three').Matrix4, bone?: number }} own What the part was told.
 * @param {(write: (rings: number[][][], color: number[]) => void) => void} shape Shapes it: `write` takes what `ringed` does.
 */
export function laidDown(into, stuff, own, shape) {
  const shapes = [];
  shape((rings, color) => shapes.push([rings, color]));
  let low = Infinity;
  for (const [rings] of shapes) for (const ring of rings) for (const [, y] of ring) low = Math.min(low, y);
  within(into, stuff, own, builder => {
    for (const [rings, color] of shapes)
      ringed(
        builder,
        rings.map(ring => ring.map(([x, y, ...rest]) => [x, y - low, ...rest])),
        color,
      );
  });
}
