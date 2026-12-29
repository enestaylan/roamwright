/**
 * What grows on a land laid out in areas (`layGround`): the turf of its lawns, beds and woods, told as `createNaturalCover` tells an open country's, so that the same
 * grass stands on both (`growGrass`). An area of `grass` is mown turf of its own colour, thicker or thinner by its `wear`; it is never even, but has dry places, trodden
 * ones and bald ones; and it keeps off the stones of its edge.
 *
 * ```js
 * import { createLaidCover } from 'roamwright/geometry/ground/laid-cover.js';
 *
 * const lawn = { surface: 'grass', colour: 0x7f8649, wear: 0.4 },
 *   cover = createLaidCover({ laidAt: x => (x > 0 ? lawn : { surface: 'asphalt', colour: 0x515255 }) });
 * cover.at(5, 0, [])[3] < 0.3; // grass stands there
 * cover.at(-5, 0, [])[3]; // 1: none
 * ```
 *
 * Worker-safe, and nothing is allocated for a sample.
 *
 * @level place
 * @need grass on the lawns and in the woods of a square, a campus, a park or streets
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * How such turf lies. `clear`: metres it keeps from what is no grass; `patch` and `spot`: metres across its drier stands and across its bald spots; `bald`: the share of a lawn in fair
 * use (`wear` 0.4) that is bare, 0 to 1, more where it is used more; `straw` and `earth`: what it dries to and what lies under it, sRGB hex.
 */
export const LAID_TURF = Object.freeze({ clear: 0.17, patch: 13, spot: 2.6, bald: 0.12, straw: 0xa29a63, earth: 0x8d7f63 });

const FAIR = 0.4, // the wear of a lawn in fair use
  LIES = { middle: 0.558, wide: 0.127 }; // how the two noises together are spread: about normal

// The mark that a share of all places lies over.
const markOver = share => LIES.middle + (LIES.wide * Math.log((1 - share) / share)) / 1.7;

const bytesOf = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];

/**
 * @param {object} options
 * @param {(x: number, z: number) => { surface: string, colour: number, wear?: number } | null} options.laidAt What is laid there, or null for a stone of an edge (`laidAt` of `layGround`).
 * @param {Partial<typeof LAID_TURF>} [options.turf] Changes to {@link LAID_TURF}.
 * @param {number} [options.seed=0] Other patches.
 * @returns {{ at: (x: number, z: number, out: number[]) => number[], colorAt: (x: number, z: number, out: number[]) => number[], grass: string }} `at` writes `[dry, damp, stony, worn]`, `worn` 1
 *   where nothing grows; `colorAt` the turf's tone there, sRGB, 0 to 255; `grass`, the sward that grows there.
 */
export function createLaidCover({ laidAt, turf = {}, seed = 0 }) {
  const { clear, patch, spot, bald, straw, earth } = { ...LAID_TURF, ...turf },
    { vnoise } = createNoise(seed + 71),
    [dead, bare] = [bytesOf(straw), bytesOf(earth)],
    tones = new Map(), // an area's colour, as bytes
    last = { x: NaN, z: NaN, shares: [0, 0, 0, 1], area: null }; // the same place is asked about several times in a row
  const grassAt = (x, z) => {
    const area = laidAt(x, z);
    return area?.surface === 'grass' ? area : null;
  };
  function read(x, z) {
    if (last.x === x && last.z === z) return;
    const { shares } = last,
      area = grassAt(x, z);
    last.x = x;
    last.z = z;
    last.area = area;
    if (!area || !grassAt(x + clear, z) || !grassAt(x - clear, z) || !grassAt(x, z + clear) || !grassAt(x, z - clear)) {
      shares[0] = shares[1] = shares[2] = 0;
      shares[3] = 1;
      return;
    }
    const wear = area.wear ?? 0.4,
      stand = 0.7 * vnoise(x / patch, z / patch, 1) + 0.3 * vnoise(x / (patch * 0.3), z / (patch * 0.3), 2),
      small = 0.65 * vnoise(x / spot, z / spot, 3) + 0.35 * vnoise(x / (spot * 0.31), z / (spot * 0.31), 4);
    shares[0] = clamp(wear * 0.7 + (stand - 0.5) * 1.5, 0, 1);
    shares[1] = clamp(0.55 - wear * 0.5 - (stand - 0.5) * 1.1, 0, 1);
    shares[2] = 0;
    // it is bald where it is dry already, and feet go over it
    if (bald <= 0 || wear <= 0) {
      shares[3] = 0;
      return;
    }
    const mark = markOver(clamp((bald * wear) / FAIR, 0.001, 0.9));
    shares[3] = Math.min(0.9, sstep(mark - 0.07, mark + 0.09, 0.62 * small + 0.5 * stand));
  }
  function toneOf({ colour }) {
    if (!tones.has(colour)) tones.set(colour, bytesOf(colour));
    return tones.get(colour);
  }
  return {
    at(x, z, out) {
      read(x, z);
      for (let i = 0; i < 4; i++) out[i] = last.shares[i];
      return out;
    },
    colorAt(x, z, out) {
      read(x, z);
      const green = last.area ? toneOf(last.area) : bare,
        [dry, , , worn] = last.shares,
        sere = 0.6 * sstep(0.35, 0.95, dry),
        open = sstep(0.4, 0.85, worn);
      for (let i = 0; i < 3; i++) out[i] = Math.round(lerp(lerp(green[i], dead[i], sere), bare[i], open)); // tables are read by it
      return out;
    },
    grass: 'lawn',
  };
}
