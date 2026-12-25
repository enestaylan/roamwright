/**
 * What a beast wears and bears, drawn into its own skin so that it goes with every breath and step: straps crossed over its trunk, blades hung on them, an axe with two blades in its
 * hand. Each is told to `limbedSkins` in `dress`.
 *
 * ```js
 * import { hangBlades, strapTrunk } from 'roamwright/geometry/animals/beast-gear.js';
 * import { limbedAtOnce } from 'roamwright/geometry/animals/limbed-body.js';
 * import { PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';
 *
 * const straps = [{ along: 0.2, lean: 0.17 }, { along: 0.2, lean: -0.2, off: 0.024 }];
 * const skin = limbedAtOnce(PROWLER, {
 *   level: 1,
 *   dress(builder, body) {
 *     strapTrunk(builder, body, straps);
 *     hangBlades(builder, body, [{ strap: straps[0], round: 0.95, long: 0.42 }]);
 *   },
 * });
 * ```
 *
 * @level part
 * @need a beast that wears straps and weapons, or holds an axe
 * @module
 */
import { unit } from '../../math/numbers/vectors.js';
import { C } from '../builder/primitives.js';
import { shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { onSkin } from './on-skin.js';
import { sectionAt } from './saurian-landmarks.js';

/** The usual stuffs of a beast's gear, sRGB. */
export const GEAR_COLOURS = Object.freeze({ leather: 0x3a2a1c, iron: 0x6c6a66, grip: 0x4a3626 });

const TURN = Math.PI * 2,
  NEAR = 2, // the detail above which a beast is close by
  WORN = { off: 0.012, wide: 0.05, lean: 0 };

/**
 * @typedef {object} TrunkStrap A strap that goes once round a trunk. Its measures are shares of the beast's hip height, as its build's are.
 * @property {number} along Where along the trunk it goes round, as its rows are placed.
 * @property {number} [lean=0] How far its top is before its foot.
 * @property {number} [wide=0.05] Its breadth.
 * @property {number} [off=0.012] How far it lies off the hide: more for one that crosses over another.
 */

// The point of a strap `angle` round from the top of the back, `lift` off the hide, and the way out there.
function strapAt({ build, field }, { along, lean = WORN.lean }, angle, lift, shift = 0) {
  const z = along + 0.5 * lean * Math.cos(angle) + shift,
    { row, back } = sectionAt(build.trunk, z),
    way = unit([Math.sin(angle), back[0] * Math.cos(angle), back[1] * Math.cos(angle)]),
    guess = Math.cos(angle) > 0 ? row[2] : row[3],
    skin = onSkin(field, [0, row[0], row[1]], way, guess * Math.abs(Math.cos(angle)) + row[4] * Math.abs(Math.sin(angle)));
  return { at: skin.map((v, c) => v + way[c] * lift), way };
}

/**
 * Draws straps of leather round the trunk.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin being made.
 * @param {object} body The beast just made, as `dress` is handed it: its `build`, its `level` and the names of its `bones`.
 * @param {TrunkStrap[]} straps
 * @param {{ leather?: number }} [options] Their colour, sRGB.
 */
export function strapTrunk(builder, body, straps, { leather = GEAR_COLOURS.leather } = {}) {
  const { hip } = body.build,
    round = body.level > NEAR ? 40 : 14,
    colour = C(leather);
  for (const strap of straps) {
    const { wide, off } = { ...WORN, ...strap },
      // across the band: down into the hide, up over it, and down again
      across = [
        [-0.56, -0.01],
        [-0.5, off],
        [0, off + 0.006],
        [0.5, off],
        [0.56, -0.01],
      ];
    builder.grid(
      across.map(([share, lift]) =>
        Array.from({ length: round + 1 }, (_, i) =>
          strapAt(body, strap, ((i % round) / round) * TURN, lift, share * wide).at.map(v => v * hip),
        ),
      ),
      {
        round: true,
        color: (r, c) => shade(colour, (r === 2 ? 1.15 : 0.7) * (0.85 + 0.3 * Math.abs(Math.sin(c * 1.9)))),
        hide: () => [160, 0.35, HIDE.grains, 0.15],
        bones: (r, c, at) => body.follows(at.map(v => v / hip)),
      },
    );
  }
}

/**
 * Hangs bare blades on straps, each by its hilt.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin being made.
 * @param {object} body The beast just made, as `dress` is handed it: its `build`, its `level` and the names of its `bones`.
 * @param {Array<{ strap: TrunkStrap, round: number, long: number, turn?: number }>} blades Each: the strap it hangs on, how far round from the back (radians, to the right above 0),
 *   its length in hip heights, and how far it is turned from hanging straight.
 * @param {{ iron?: number, grip?: number }} [options] Their colours, sRGB.
 */
export function hangBlades(builder, body, blades, { iron = GEAR_COLOURS.iron, grip = GEAR_COLOURS.grip } = {}) {
  const { hip } = body.build,
    sides = body.level > NEAR ? 8 : 4,
    [steel, wound] = [C(iron), C(grip)];
  for (const { strap, round, long, turn = 0 } of blades) {
    const { at, way } = strapAt(body, strap, round, 0.045),
      down = unit([0.12 * way[0], -1, turn]),
      bone = body.follows(at),
      point = u => at.map((v, c) => (v + down[c] * long * u + way[c] * 0.02 * u) * hip),
      piece = (from, to, width, thick, colour, hide) =>
        builder.loft(
          [from, (from + to) / 2, to].map((u, i) => [...point(u), width * hip * (i === 2 && to > 0.9 ? 0.15 : 1), thick * hip]),
          { sides, steps: 1, up: way, square: 3, color: () => colour, hide, bones: () => bone },
        );
    piece(0, 1, 0.024, 0.005, steel, () => [260, 0.35, HIDE.metal, 0.55]);
    piece(-0.02, 0.02, 0.05, 0.012, steel, () => [200, 0.5, HIDE.metal, 0.4]);
    piece(-0.3, -0.02, 0.013, 0.013, wound, () => [240, 0.5, HIDE.grains, 0.1]);
  }
}

/**
 * Puts an axe with two blades in a beast's right hand, its haft along the palm, in the crook of the fingers.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin being made.
 * @param {object} body The beast just made, as `dress` is handed it: its `build`, its `level` and the names of its `bones`.
 * @param {object} [options]
 * @param {number} [options.limb=0] Which of its build's limbs holds it.
 * @param {number} [options.ahead=0.72] How far the haft reaches before the hand, in hip heights.
 * @param {number} [options.behind=0.36] How far behind it.
 * @param {number} [options.head=0.62] Where along the haft the blades sit.
 * @param {number} [options.reach=0.27] How far out each blade's edge is.
 * @param {number} [options.iron] The blades' colour, sRGB.
 * @param {number} [options.grip] The haft's.
 */
export function bearTwinAxe(
  builder,
  body,
  { limb = 0, ahead = 0.72, behind = 0.36, head = 0.62, reach = 0.27, iron = GEAR_COLOURS.iron, grip = GEAR_COLOURS.grip } = {},
) {
  const { build, level, bones } = body,
    { hip, limbs } = build,
    arm = limbs[limb],
    [px, py, pz] = arm.at[3],
    { way = [0, 0, 1], up = [0, 1, 0], long, thick } = arm.digits,
    // on the palm's side of the fingers
    held = [px + 0.42 * long * way[0] - 1.35 * thick * up[0], py + 0.42 * long * way[1] - 1.35 * thick * up[1], pz],
    bone = [bones.indexOf(`${arm.name}PalmR`), 0, 1],
    along = (z, y = 0) => [held[0], held[1] + y, held[2] + z],
    piece = (rows, colour, hide, options = {}) =>
      builder.loft(
        rows.map(([at, wide, deep]) => [...at, wide, deep].map(v => v * hip)),
        {
          ...{ sides: level > NEAR ? 10 : 5, steps: level > NEAR ? 3 : 1, up: [0, 1, 0] },
          ...{ color: () => C(colour), hide, bones: () => bone, ...options },
        },
      ),
    shaft = [
      [along(-behind), 0.02, 0.02],
      [along(0.1), 0.023, 0.023],
      [along(ahead), 0.022, 0.022],
    ];
  piece(shaft, grip, () => [240, 0.5, HIDE.grains, 0.12]);
  // each blade widens from the haft to a curved edge
  for (const side of [-1, 1]) {
    const flare = [
      [along(head, 0), 0.055, 0.022],
      [along(head, (side * reach) / 2.7), 0.075, 0.018],
      [along(head, (side * reach * 2) / 2.7), 0.15, 0.011],
      [along(head, side * reach), 0.17, 0.002],
    ];
    piece(flare, iron, () => [220, 0.45, HIDE.metal, 0.6], { up: [1, 0, 0] });
  }
}
