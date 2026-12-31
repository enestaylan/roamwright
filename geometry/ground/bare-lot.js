/**
 * Ground laid bare: the lot where a house was torn down, a yard that lorries turn in, a field kept for parking. Nothing about it is drawn with a ruler: the earth ends in tongues over each other,
 * each a shade darker and farther out, it is lighter here and darker there, wheels have left their marks, grass has come back in places, and weeds stand along the rim. It gives the rows for what
 * lays the ground, for its cover and for its plants. Worker-safe.
 *
 * ```js
 * import { bareLot } from 'roamwright/geometry/ground/bare-lot.js';
 *
 * const lot = bareLot({
 *   outline: [[0, 0], [2, 24], [31, 26], [34, 3]],
 *   patches: [[12, 10, 6, 0.86]],
 *   grown: [[27, 20, 3]],
 *   wheels: [[[4, 3], [14, 9], [18, 22]]],
 * });
 * console.log(lot.areas.length, lot.cover.length, lot.rows.length); // for createLaidLand, createNaturalCover and plantWays
 * ```
 *
 * @level part
 * @need bare earth where something was torn down, with a ragged edge, patches, wheel marks and weeds
 * @module
 */
import { curvedLine } from '../../math/plane/curve.js';
import { wanderedLine, wanderedRing } from '../../math/plane/drawn-edges.js';
import { insetPolygon, polygonArea } from '../../math/plane/polygon.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { besideLine } from './kerb-side.js';

const STEP = 0.8, // metres from one point of a ragged edge to the next
  // the tongues of the earth: how far within the outline each begins, metres, how light it is, and how far it strays
  TONGUES = [[0.5, 0.84, 0.95], [1.4, 0.88, 1.2], [2.4, 0.92, 1.4], [3.6, 0.96, 1.6], [5, 1, 1.8]], // prettier-ignore
  RINGS = [1, 0.78, 0.56], // a patch lies in rings, each nearer to its own tone
  TUFTS = 9, // how many a place with grass is broken into
  WHEEL = { gauge: 1.7, width: 0.26, share: 0.91, fades: 0.16 },
  SPOT = { points: 26, least: 0.74, wander: 0.4, flat: 0.66 },
  AROUND = 4; // metres past the outline to which the turf under it reaches

/** The grass that lies under and round a lot: its colour is that of the ground's cover, so that no line shows where it ends. */
export const LOT_TURF = Object.freeze({ surface: 'grass', colour: 0x666a4b, wear: 0.5, seed: 4, covered: true });
/** How such a lot is covered unless told: dry, stony and trodden. */
export const LOT_COVER = Object.freeze({ soft: 3, dry: 0.97, damp: 0, stony: 0.42, worn: 0.93 });
/** What comes up first along the rim of a lot, in clumps, and reaches in over it: `plants` of `plantWays`. */
export const LOT_WEEDS = Object.freeze([
  { kinds: ['bunchGrass', 'thistle', 'bunchGrass', 'underwood'], every: 1.1, back: -1, deep: 2.6, side: 1, loose: 0.8, chance: 0.5, needs: 0.4, size: [0.3, 0.8] }, // prettier-ignore
  { kinds: ['bunchGrass', 'bunchGrass', 'thistle'], every: 1.9, back: 0.6, deep: 3, side: -1, loose: 1.1, chance: 0.42, needs: 0.4, size: [0.22, 0.55] }, // prettier-ignore
]);

const shaded = (hex, share) =>
    [16, 8, 0].reduce((sum, shift) => sum | (Math.min(255, Math.round(((hex >> shift) & 255) * share)) << shift), 0),
  spot = ([x, y, radius], share, seed) =>
    wanderedRing({ ...SPOT, x, y, rx: radius * share, ry: radius * share * SPOT.flat, turn: seed * 1.7, seed });

// Grass comes back in tufts that run together towards the middle.
function tufts([x, z, radius], seed) {
  const random = mulberry32(seed * 131 + 7);
  return Array.from({ length: TUFTS }, (_, i) => {
    const [turn, out] = [i * 2.4 + random(), radius * Math.sqrt((i + 0.3) / TUFTS)];
    return { ...LOT_TURF, points: spot([x + Math.cos(turn) * out, z + Math.sin(turn) * out, radius], 0.16 + 0.24 * random(), seed + i) };
  });
}

/**
 * @param {number[][]} outline As it was read off, whichever way round: `[x, z]`, metres.
 * @returns {number[][]} The same as `insetPolygon` wants it.
 */
export const roundAbout = outline => (polygonArea(outline) > 0 ? outline : [...outline].reverse());

/**
 * An outline as earth, spilt gravel or a dug bed has it: no straight side.
 * @param {number[][]} outline `[x, z]`, metres.
 * @param {object} [how]
 * @param {number} [how.inset=0] How far within the outline it runs, metres; below nought, without.
 * @param {number} [how.reach=0.95] How far it strays to either side, metres.
 * @param {number} [how.seed=1]
 * @returns {number[][]} A point every 0.8 m or so.
 */
export function raggedOutline(outline, { inset = 0, reach = 0.95, seed = 1 } = {}) {
  const points = roundAbout(outline),
    inner = insetPolygon(points, inset) ?? points;
  return wanderedLine([...inner, inner[0]], { step: STEP, reach, seed }).slice(0, -1);
}

// Two wheels of one axle; the one bites sooner, the other holds on longer.
function wheelMarks(line, i, earth) {
  const way = curvedLine(line, { bend: 0.03 }),
    faint = Math.max(1, Math.round(way.length * WHEEL.fades)) * (1 + (i % 2)),
    colour = shaded(earth, WHEEL.share + 0.02 * (i % 3));
  return [way.slice(faint), way.slice(0, -faint)]
    .filter(wheel => wheel.length > 1)
    .map((wheel, side) => ({
      ...{ surface: 'soil', colour, wear: 0.9, width: WHEEL.width },
      line: besideLine(wheel, ((side ? 1 : -1) * WHEEL.gauge) / 2),
    }));
}

/**
 * @param {object} lot
 * @param {number[][]} lot.outline Where the earth lies bare, `[x, z]`, metres.
 * @param {number} [lot.earth=0xb3a58e] Its colour, sRGB hex.
 * @param {number[][]} [lot.patches=[]] Where it lies lighter or darker: `[x, z, radius, how light]`, 1 as the rest.
 * @param {number[][]} [lot.grown=[]] Where grass has come back: `[x, z, radius]`.
 * @param {number[][][]} [lot.wheels=[]] Where somebody drove: the middle of each way, a point every few metres.
 * @param {object} [lot.cover] Over {@link LOT_COVER}: the fields of an area of `createNaturalCover`, `tones` among them.
 * @param {object[]} [lot.weeds] What stands along its rim, as `plants` of `plantWays`: {@link LOT_WEEDS}.
 * @param {number} [lot.seed=0] Another seed strays another way.
 * @returns {{ areas: object[], cover: object[], rows: object[], within: number[][] }} `areas` of the laid ground, `cover` for `areas` of `createNaturalCover`, `rows` for `ways` of `plantWays`,
 *   and `within`, the outline of the part where nothing stands.
 */
export function bareLot({ outline, earth = 0xb3a58e, patches = [], grown = [], wheels = [], cover = {}, weeds = LOT_WEEDS, seed = 0 }) {
  const points = roundAbout(outline),
    soil = (share, on) => ({ surface: 'soil', colour: shaded(earth, share), wear: 0.72, seed: 0, points: on });
  return {
    areas: [
      { ...LOT_TURF, points: insetPolygon(points, -AROUND) ?? points },
      ...TONGUES.filter(([inset], i) => !i || insetPolygon(points, inset)).map(([inset, share, reach], i) =>
        soil(share, raggedOutline(points, { inset, reach, seed: seed * 7 + i + 1 })),
      ),
      ...patches.flatMap(([x, z, radius, light], i) =>
        RINGS.map((share, k) => soil(1 + ((light - 1) * (k + 1)) / RINGS.length, spot([x, z, radius], share, seed * 11 + i * 3 + k))),
      ),
      ...wheels.flatMap((line, i) => wheelMarks(line, i, earth)),
      ...grown.flatMap((place, i) => tufts(place, seed * 50 + i * 10 + 3)),
    ],
    cover: [
      { ...LOT_COVER, ...cover, points },
      ...grown.map(([x, z, radius]) => ({ x, z, radius, soft: radius, worn: 0.2, dry: 0.45, tones: { straw: 0x8a8755 } })),
    ],
    rows: [{ line: [...points, points[0]], width: 0, plants: weeds }],
    within: insetPolygon(points, 3.5) ?? points,
  };
}
