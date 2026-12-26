/**
 * A cut through a vein of black glass in a mountainside: one upright polished face, thirty paces or so long, under a broken crest, with a smoky sheet
 * behind it, steps of native rock that go back into the mountain, and blurred figures that seem to stand within the glass. Obsidian, jet, a wall of
 * frozen magma. The rocks heaped at its ends and along its crest are the world's own: the function gives back where they belong. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder, mulberry32 } from 'roamwright';
 * import { glassCut } from 'roamwright/geometry/land/glass-cut.js';
 *
 * const [glass, smoke, shades, rock] = [1, 2, 3, 4].map(() => new GeometryBuilder());
 * const { point, crest } = glassCut({ glass, smoke, shades, rock }, { x: 0, z: 0, ground: 12, high: 9, random: mulberry32(3) });
 * console.log(point(0, 0, crest(0.5))); // the lip over its middle
 * ```
 *
 * @level part
 * @need a wall of obsidian or black glass in a cliff, with shapes that move inside it
 * @module
 */
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/** Its colours, sRGB hex: the glass and its flaws, the smoke behind it dark and light, the figures and their edges, and the rock with its seams. */
export const GLASS_CUT_TONES = Object.freeze({
  glass: 0x181820,
  flaw: 0x353039,
  smoke: 0x34333c,
  haze: 0x49454e,
  shade: 0x191822,
  blur: 0x3c3944,
  rock: 0x29252b,
  seam: 0x4c4545,
});

const COLUMNS = 30,
  ROWS = 20,
  UNDER = 9, // metres the face goes on under the ground
  HEEL = 23, // and the rock at its ends
  // the steps of rock behind the crest, from the lip back into the mountain: how far back, and how much higher or lower, metres
  STEPS = [
    [0, 0],
    [1.2, 0.6],
    [3.2, 1.1],
    [5, -0.4],
    [7, -2],
    [8, -29],
  ];

// How broad a figure in the glass is at each height of it: feet that trail off, shoulders, a neck, a head.
const girth = v => (v > 0.99 ? 0.015 : v > 0.86 ? 0.057 : v > 0.8 ? 0.04 : 0.17 - 0.09 * Math.sin(v * 4.2 + 1));

/**
 * Builds it into four builders of the world's own frame.
 *
 * @param {{ glass: object, smoke: object, shades: object, rock: object }} into Geometry builders: the polished face, for a material that shines; the
 *   sheet behind it; the figures; and the mountain's own rock.
 * @param {object} options Metres.
 * @param {number} options.x The middle of the face.
 * @param {number} options.z
 * @param {number} options.ground The height of the ground there.
 * @param {number} [options.angle=0] Which way it runs, radians: 0 along z, facing −x.
 * @param {number} [options.side=1] 1, or -1 for a face the other way.
 * @param {number} [options.high=8.7] To about its crest.
 * @param {number} [options.long=23.4] From end to end.
 * @param {number} [options.recess=0] How much deeper the figures and the smoke lie behind the glass: room for a reflection.
 * @param {number} [options.figures=11] How many there are, 0 for none.
 * @param {Partial<typeof GLASS_CUT_TONES>} [options.tones]
 * @param {() => number} options.random Repeatable numbers, for the figures.
 * @returns {{ point: (back: number, along: number, up: number) => number[], crest: (share: number) => number, half: number }} `point` is the place so
 *   far behind the face, along it and up in the world; `crest` the height of its lip at a share of its length, 0 to 1; `half` half that length.
 */
export function glassCut(
  into,
  { x, z, ground, angle = 0, side = 1, high = 8.7, long = 23.4, recess = 0, figures = 11, tones = {}, random },
) {
  const paints = Object.fromEntries(Object.entries({ ...GLASS_CUT_TONES, ...tones }).map(([name, hex]) => [name, C(hex)])),
    [cos, sin] = [Math.cos(angle), Math.sin(angle)],
    half = long / 2,
    point = (back, along, up) => [x + cos * side * back + sin * along, up, z - sin * side * back + cos * along],
    crest = t => ground + high * (0.87 + 0.13 * Math.sin(4 * t) + 0.08 * Math.cos(11 * t) + 0.04 * Math.sin(31 * t)),
    cut = t => half * (2 * t - 1),
    flip = side > 0,
    fold = (u, v) => Math.sin(32 * u + 5 * v + Math.cos(16 * v)) + 0.52 * Math.sin(45 * v + 13 * u),
    rises = (u, v) => ground - UNDER + v * (crest(u) - ground + UNDER),
    sheet = (builder, back, color) =>
      sampleSurface(builder, COLUMNS, ROWS, (u, v) => point(back(v), cut(u), rises(u, v)), color, { flip, blend: true }),
    step = (u, share) => {
      const [back, up] = STEPS[Math.round(share * (STEPS.length - 1))];
      return [back * (1 + 0.15 * Math.sin(21 * u)), crest(u) + up + share * Math.cos(56 * u)];
    };
  sheet(
    into.glass,
    () => 0,
    (u, v) => (fold(u, v) > 0.92 ? paints.flaw : paints.glass),
  );
  // the smoke behind it keeps its top at the broken lip
  sheet(
    into.smoke,
    v => (recess + 1.15) * (1 - v ** 8),
    (u, v) => (fold(u, v) > 0 ? paints.haze : paints.smoke),
  );
  sampleSurface(
    into.rock,
    COLUMNS,
    STEPS.length - 1,
    (u, v) => {
      const [back, up] = step(u, v);
      return point(back, cut(u), up);
    },
    (u, v) => (Math.sin(30 * u + 3 * v) > 0.55 ? paints.seam : paints.rock),
    { flip },
  );
  for (const end of [-1, 1]) {
    const t = (end + 1) / 2;
    sampleSurface(
      into.rock,
      STEPS.length - 1,
      1,
      (u, v) => {
        const [back, up] = step(t, u);
        return point(back, cut(t), v ? up : ground - HEEL);
      },
      paints.rock,
      { flip: end === side },
    );
  }
  // blurred heads and trailing folds, whose colour dies into the glass towards their feet
  for (let i = 0; i < figures; i++) {
    const at = cut((i + 0.5) / figures) + (random() - 0.5) * (long / figures) * 0.4,
      foot = ground - 1.4 + random() * high * 0.38,
      size = 2.05 + random() * 1.55,
      blur = C(tones.blur ?? GLASS_CUT_TONES.blur, 0.2, random);
    sampleSurface(
      into.shades,
      6,
      14,
      (u, v) => {
        const bend = 0.22 * Math.sin(v * 3 + i) * (1 - v) ** 2;
        return point(
          recess + 0.29 + (i % 3) * 0.1,
          at + size * ((u * 2 - 1) * girth(v) + bend),
          foot + size * (v + 0.09 * Math.sin(u * 8 + i) * (1 - v)),
        );
      },
      (u, v) => (Math.abs(u - 0.5) < 0.26 && v > 0.22 ? paints.shade : blur),
      { flip, blend: true },
    );
  }
  return { point, crest, half };
}
