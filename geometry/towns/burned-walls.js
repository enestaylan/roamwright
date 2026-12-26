/**
 * The soot a burned town leaves on its own walls (`createCityWalls`): climbing their faces from fires set against them, in a band along their inner
 * foot where the houses beside them burned, and pouring out over the passages of their gates. Each is a skin of the wall's own stone laid a hand's breadth
 * off its face (`stainWallFaces`), so the stone's courses run on through it. Built into a town pass in its frame, `u` across and `v` along, placed at
 * (u, y, -v). Worker-safe.
 *
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { C } from 'roamwright/geometry/builder/primitives.js';
 * import { sootWalls } from 'roamwright/geometry/towns/burned-walls.js';
 * import { gateFrame } from 'roamwright/geometry/towns/town-frame.js';
 *
 * // `town` is the town pass (its stone builder and its ground), `plan` what the town's data tell
 * sootWalls(town, mulberry32(3), { outline: plan.outline, gates: plan.gates.map(gate => gateFrame(plan, gate)), stone: C(plan.wall) });
 * ```
 *
 * @level part
 * @need the walls of a town that was burned or sacked
 * @module
 */
import { stainSkin, stainWallFaces } from '../stones/stone-skin.js';
import { CITY_WALL } from './fort-parts.js';

/** How it climbs, metres unless said otherwise; `wall` is the wall's own measures, as `CITY_WALL` has them. */
export const WALL_SOOT = Object.freeze({
  wall: CITY_WALL,
  /** Between the places along a face that soot may climb from, and the share of them it does. */
  step: 7,
  odds: 0.45,
  /** How wide and how high such a place is, least and most; the most is this far short of the wall's head. */
  wide: Object.freeze([3, 8]),
  high: Object.freeze([3, 0.5]),
  /** The soot's darkest, a share of the wall's color, and how far it lies off the face. */
  dark: 0.2,
  off: 0.03,
  /** On either side of a gate's opening, where its towers stand, a face has none. */
  gateClear: 9,
  /** The band along the inner foot and in the passages: a piece's length, its least and most height, how dark, how far off. */
  foot: Object.freeze({ step: 6, high: Object.freeze([2.2, 3.6]), dark: 0.05, off: 0.02 }),
});

const BLACK = [0, 0, 0],
  SUNK = 0.3; // metres its foot goes under the ground

// Each face of every walled leg of the outline, as `stainWallFaces` takes one, those that look into the town and the others.
function facesOf(outline, thickness) {
  const turn = Math.sign(outline.reduce((sum, { a, b }) => sum + a[0] * b[1] - b[0] * a[1], 0)), // the way the legs go round the town
    faces = outline
      .filter(leg => !leg.open)
      .map(({ a, b }) => {
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
          [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
          half = thickness / 2;
        return [turn, -turn].map(side => [a[0] - dv * side * half, a[1] + du * side * half, du, dv, -dv * side, du * side, long]);
      });
  return { all: faces.flat(), inner: faces.map(([inner]) => inner) };
}

/**
 * Lays it.
 *
 * @param {{ stone: object, Y: (u: number, v: number) => number }} town The town pass: its stone builder and its ground.
 * @param {() => number} random The stream it is drawn from.
 * @param {object} options
 * @param {{ a: [number, number], b: [number, number], open?: boolean }[]} options.outline The wall's legs, one after another round the town.
 * @param {{ u: number, v: number, out: [number, number] }[]} options.gates Its gates (`gateFrame`).
 * @param {number[]} options.stone The wall's color, linear `[r, g, b]`.
 * @param {Partial<typeof WALL_SOOT>} [options.look]
 */
export function sootWalls(town, random, { outline, gates, stone, look = {} }) {
  const { wall, step, odds, wide, high, dark, off, gateClear, foot } = { ...WALL_SOOT, ...look },
    { all, inner } = facesOf(outline, wall.thickness),
    head = wall.gateHead + 0.1, // from the ground to the soot over a gate's lintel
    skip = (u, v) => gates.some(gate => Math.hypot(u - gate.u, v - gate.v) < wall.gate / 2 + gateClear),
    skin = ([u, v], [du, dv], [outU, outV], told) =>
      stainSkin(town.stone, { stone, stain: BLACK, u, v, du, dv, outU, outV, off, sides: true, dark, ...told });
  stainWallFaces(town.stone, random, town.Y, {
    wallColor: stone,
    stainColor: BLACK,
    faces: all,
    step,
    odds,
    width: wide,
    height: [high[0], wall.height - high[1]],
    sink: SUNK,
    skin: { off, sides: true, dark },
    skip,
    foot: { faces: inner, step: foot.step, height: foot.high, skin: { off: foot.off, dark: foot.dark }, skip },
  });
  // over each gate's passage, on both faces of its gatehouse, as the smoke poured out of it; and inside, on both its sides, where the gate burned
  for (const { u, v, out } of gates)
    for (const side of [1, -1]) {
      const across = [out[1] * side, -out[0] * side],
        face = [u + out[0] * side * wall.gatehouseFace, v + out[1] * side * wall.gatehouseFace],
        jamb = [u + (across[0] * wall.gate) / 2, v + (across[1] * wall.gate) / 2],
        beyond = out.map(value => value * side);
      skin(face, [out[1], -out[0]], beyond, { y0: town.Y(...face) + head, width: wall.gate + 1.6, height: wall.height + 1.2 - head });
      skin(
        jamb,
        out,
        across.map(value => -value),
        { y0: town.Y(...jamb) - SUNK, width: 2 * wall.gatehouseFace + 1, height: head + SUNK, dark: foot.dark, sides: false },
      );
    }
}
