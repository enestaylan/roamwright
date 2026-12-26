/**
 * The colours of heaped earth and of weathered rock by place, as what lays them asks for them: linear RGB at a corner.
 *
 * ```js
 * import { createNoise } from 'roamwright';
 * import { mottledEarth, reefTone, wornTone } from 'roamwright/geometry/land/earth-tones.js';
 *
 * const { vnoise: noise } = createNoise(7);
 * const bank = mottledEarth(0xae9672, { noise, edges: [0, 3] }); // for layEarthRows, layPosedRows
 * const ramp = wornTone({ earth: 0xd3bc94, worn: 0xa8916c, drift: 0xd2b688, across: 20, noise });
 * const reef = reefTone({ level: 12, noise }); // for layKnoll
 * ```
 *
 * @level part
 * @need the colour of a bank, of a ramp worn by feet, of an old reef's rock
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

const mixed = (a, b, share) => a.map((value, k) => value + (b[k] - value) * share);

/**
 * Earth of one colour, mottled, darker along the edges of its rows.
 *
 * @param {number} earth
 * @param {{ noise: Function, edges?: number[], fine?: number, seed?: number, from?: number, by?: number }} options `edges`, the places in a row that are its
 *   feet; `fine`, how fine its mottling is; its brightness is `from` to `from + by`.
 * @returns {(x: number, y: number, z: number, across: number) => number[]}
 */
export function mottledEarth(earth, { noise, edges = [], fine = 0.13, seed = 961, from = 0.86, by = 0.24 }) {
  const color = C(earth);
  return (x, y, z, across) => {
    const bright = (from + by * noise(x * fine, z * fine, seed)) * (edges.includes(across) ? 0.9 : 1);
    return color.map(value => value * bright);
  };
}

/**
 * A ramp's or a road's surface: worn along its middle by feet and carts, its flanks going over into the drift they slump into.
 *
 * @param {{ earth: number, worn: number, drift: number, across: number, noise: Function, middle?: number }} options `across`, the last place in a row;
 *   `middle`, what share of its breadth is worn.
 * @returns {(x: number, y: number, z: number, across: number) => number[]}
 */
export function wornTone({ earth, worn, drift, across: last, noise, middle = 1 / 3 }) {
  const [own, track, sand] = [earth, worn, drift].map(color => C(color)),
    half = 1.01 * ((last - 2) / 2) * middle;
  return (x, y, z, across) => {
    const bright = 0.92 + 0.14 * noise(x * 0.11, z * 0.11, 961);
    if (across === 0 || across === last) return sand.map(value => value * bright);
    const share = Math.abs(across - last / 2) <= half ? 0.55 * noise(x * 0.3, z * 0.3, 963) + 0.3 : 0;
    return mixed(own, track, share).map(value => value * bright);
  };
}

/**
 * A rise in the ground's own colours: at its feet what the land under it is painted, going over towards a tone of its own up to its crest, so that it grows out
 * of the plain it stands on.
 *
 * @param {object} options
 * @param {number} options.earth Its own tone, and
 * @param {number} options.share how much of it there is at the crest, 0 to 1.
 * @param {number} options.crest Which point of a row is its crest.
 * @param {(x: number, z: number) => number[]} options.landAt What the land is painted at a place, linear RGB.
 * @param {(x: number, z: number, seed: number) => number} options.noise Smooth noise in 0..1.
 * @param {number} [options.lift=1] What its brightness is raised by, where its material reads darker than the land's.
 * @returns {(x: number, y: number, z: number, across: number) => number[]}
 */
export function risenTone({ earth, share, crest, landAt, noise, lift = 1 }) {
  const own = C(earth);
  return (x, y, z, across) => {
    const bright = lift * (0.86 + 0.22 * noise(x * 0.02, z * 0.02, 77)) * (0.95 + 0.1 * noise(x * 0.13, z * 0.13, 961));
    return mixed(landAt(x, z), own, share * (1 - Math.abs(across - crest) / crest)).map(value => value * bright);
  };
}

/** An old reef's colours: its rock from bone to cream, what has run down its sides, the sand on it. */
export const REEF = Object.freeze({ bone: 0xd4c7a9, cream: 0xe4d8bc, ochre: 0xb48b55, rust: 0x93603f, sand: 0xc9aa78 });

/**
 * A knoll of old reef or limestone, for `layKnoll`: streaked down its sides where water ran, its pits shadowed, sand in the hollows of its top.
 *
 * @param {{ level: number, noise: Function, tones?: Partial<typeof REEF> }} options `level`, its top's height.
 * @returns {(x: number, y: number, z: number, part: string, height: number, angle: number) => number[]}
 */
export function reefTone({ level, noise, tones }) {
  const { bone, cream, ochre, rust, sand } = Object.fromEntries(
    Object.entries({ ...REEF, ...tones }).map(([name, color]) => [name, C(color)]),
  );
  return (x, y, z, part, height, angle) => {
    if (part === 'sand') return sand.map(value => value * (0.94 + 0.1 * noise(x * 0.2, z * 0.2, 971)));
    let color = mixed(bone, cream, noise(x * 0.05, z * 0.05 + y * 0.1, 973));
    if (part === 'side') {
      // streaks: fine round it, long down its side
      color = mixed(color, ochre, clamp((noise(angle * 38, y * 0.12, 975) - 0.55) * 2.2, 0, 0.75));
      color = mixed(color, rust, clamp((noise(angle * 61 + 7, y * 0.09, 977) - 0.68) * 2.6, 0, 0.6) * (1 - height * 0.5));
      return color.map(value => value * (0.78 + 0.26 * noise(x * 0.9 + y * 0.6, z * 0.9 - y * 0.6, 979)));
    }
    color = mixed(color, ochre, clamp((noise(x * 0.03, z * 0.03, 983) - 0.5) * 1.4, 0, 0.38));
    return mixed(color, sand, clamp((level - y) * 2 + (noise(x * 0.07, z * 0.07, 981) - 0.68), 0, 0.7));
  };
}
