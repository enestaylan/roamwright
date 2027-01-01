/**
 * Ground laid bare: the lot where a house was torn down, a yard that lorries turn in, a field kept for parking. Nothing about it is drawn with a ruler: the earth ends in tongues over each other,
 * each a shade darker and farther out, it is lighter here and darker there, rain has washed it down a slope in fans and stones have rolled to the foot of it, wheels have left their marks, grass has come back in places, and weeds stand along the rim. It gives the rows for what
 * lays the ground, for its cover and for its plants. Worker-safe.
 *
 * ```js
 * import { bareLot, brokenRelief } from 'roamwright/geometry/ground/bare-lot.js';
 *
 * const lot = bareLot({
 *   outline: [[0, 0], [2, 24], [31, 26], [34, 3]],
 *   patches: [[12, 10, 6, 0.86]],
 *   grown: [[27, 20, 3]],
 *   wheels: [[[4, 3], [14, 9], [18, 22]]],
 * });
 * console.log(lot.areas.length, lot.cover.length, lot.rows.length); // for createLaidLand, createNaturalCover and plantWays
 *
 * // the broken face of a cut bank: no turf round it, two fans of fine earth, and stones that rolled down to its foot
 * const face = bareLot({
 *   ...{ outline: [[0, 0], [2, 24], [31, 26], [34, 3]], turf: null, weeds: [] },
 *   runs: [{ line: [[8, 4], [10, 20]], width: 5 }, { line: [[22, 6], [21, 23]], width: 3, light: 0.9 }],
 *   scree: { foot: [[2, 23], [31, 25]] },
 * });
 * console.log(face.seams.length); // for buildRockOutcrop
 * const worn = bareLot({ at: [40, 12, 4], turf: null }); // a small worn place on a dry hill
 * const lift = brokenRelief({ outline: face.cover[0].points, humps: [[9, 12, 7, 1.4]], gullies: [{ line: [[16, 2], [15, 24]], width: 4, deep: 0.8 }] });
 * console.log(worn.areas.length, lift(9, 12)); // what to add to the height of the slope there
 * ```
 *
 * @level part
 * @need bare earth where something was torn down or a bank was cut, with a ragged edge, patches, wheel marks, washed fans, scree and weeds
 * @module
 */
import { curvedLine } from '../../math/plane/curve.js';
import { wanderedLine, wanderedRing } from '../../math/plane/drawn-edges.js';
import { insetPolygon, insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { createNoise } from '../../math/numbers/noise.js';
import { sstep } from '../../math/numbers/scalar.js';
import { besideLine } from './kerb-side.js';
import { lineDistance } from './path-field.js';

const STEP = 0.8, // metres from one point of a ragged edge to the next
  // the tongues of the earth: how far within the outline each begins, metres, how light it is, and how far it strays
  TONGUES = [[0.5, 0.84, 0.95], [1.4, 0.88, 1.2], [2.4, 0.92, 1.4], [3.6, 0.96, 1.6], [5, 1, 1.8]], // prettier-ignore
  RINGS = [1, 0.78, 0.56], // a patch lies in rings, each nearer to its own tone
  TUFTS = 9, // how many a place with grass is broken into
  WHEEL = { gauge: 1.7, width: 0.26, share: 0.91, fades: 0.16 },
  SPOT = { points: 26, least: 0.74, wander: 0.4, flat: 0.66 },
  WITHIN = 0.12, // of its radius, how much smaller each metre farther in makes a tongue of a small place
  AROUND = 4, // metres past the outline to which the turf under it reaches
  // a fan of washed earth: how broad it is at its head beside its foot, how far its rim strays beside its breadth, and its layers: how broad and how near to its own tone
  FAN = { head: 0.28, strays: 0.17, layers: [[1, 0.35], [0.74, 0.7], [0.46, 1]] }, // prettier-ignore
  // stones on a slope lie in bands up from its foot: the largest rolled farthest
  SCREE = { apart: 1.9, bands: 4, size: [0.07, 0.42], many: 1.5, shrinks: 0.66, light: 0.86, seed: 0 };

const { fbm } = createNoise(0);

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
  lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0),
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

// Rain carries the fine earth down and spreads it: a tongue that widens to its foot, paler or darker towards its middle.
function fan({ line, width, light = 1.06 }, earth, seed) {
  const way = curvedLine(line, { bend: 0.05 }),
    // a metre to either side of the way, then as far out as the fan is broad there
    [left, right] = [1, -1].map(side => besideLine(way, side)),
    half = way.map((_, i) => (width / 2) * (FAN.head + (1 - FAN.head) * Math.sin(((i / (way.length - 1)) * Math.PI) / 2))),
    rim = (beside, broad) => way.map(([x, z], i) => [x + (beside[i][0] - x) * half[i] * broad, z + (beside[i][1] - z) * half[i] * broad]);
  return FAN.layers.map(([broad, near], k) => ({
    ...{ surface: 'soil', colour: shaded(earth, 1 + (light - 1) * near), wear: 0.8, seed: 0 },
    points: raggedOutline([...rim(left, broad), ...rim(right, broad).reverse()], { reach: width * broad * FAN.strays, seed: seed + k }),
  }));
}

// Bands of stones up from the foot, for `buildRockOutcrop`: small ones stay above, large ones lie below.
function screeOn(points, { foot, ...how }, earth) {
  const { apart, bands, size, many, shrinks, light, seed, kind = 'broken' } = { ...SCREE, ...how },
    fine = curvedLine(foot, { bend: 0.05 }),
    inward = [1, -1].map(side => besideLine(fine, side)).map(line => line.filter(([x, z]) => insidePolygon(points, x, z)).length),
    side = inward[0] >= inward[1] ? 1 : -1;
  return Array.from({ length: bands }, (_, band) => {
    const line = besideLine(fine, side * apart * (band + 0.35)).filter(([x, z]) => insidePolygon(points, x, z));
    if (line.length < 2) return null;
    const share = shrinks ** band;
    return {
      ...{ line, kind, spread: apart * 0.8, seed: seed * 31 + band * 7 + 3 },
      ...{
        count: Math.max(2, Math.round(lengthOf(line) * many * (1 - 0.12 * band))),
        size: [size[0], size[0] + (size[1] - size[0]) * share],
      },
      colour: shaded(earth, light * (0.94 + 0.05 * (band % 3))),
    };
  }).filter(Boolean);
}

/**
 * @param {object} lot
 * @param {number[][]} [lot.outline] Where the earth lies bare, `[x, z]`, metres.
 * @param {number[]} [lot.at] Instead of an outline, a worn place on open ground: its middle and how far it reaches, `[x, z, radius]`, metres.
 * @param {number} [lot.earth=0xb3a58e] Its colour, sRGB hex.
 * @param {number} [lot.shades=1] How much darker its tongues lie towards the rim: 0, all in one tone, where the ground beside it is as bare.
 * @param {number[][]} [lot.patches=[]] Where it lies lighter or darker: `[x, z, radius, how light]`, 1 as the rest.
 * @param {number[][]} [lot.grown=[]] Where grass has come back: `[x, z, radius]`.
 * @param {number[][][]} [lot.wheels=[]] Where somebody drove: the middle of each way, a point every few metres.
 * @param {object} [lot.cover] Over {@link LOT_COVER}: the fields of an area of `createNaturalCover`, `tones` among them.
 * @param {object[]} [lot.weeds] What stands along its rim, as `plants` of `plantWays`: {@link LOT_WEEDS}.
 * @param {object | null} [lot.turf] The grass under and round it, an area: {@link LOT_TURF}; null where the ground about it is covered already.
 * @param {{ line: number[][], width: number, light?: number }[]} [lot.runs=[]] Fans of earth washed down a slope: the middle of each from its head to its foot, its breadth there, metres, and how
 *   light it is (1.06).
 * @param {object} [lot.scree] Stones that rolled down it: `foot`, the line along its foot, and if wanted `size`, the least and the greatest, metres, `many` to a metre of the lowest band, `bands`
 *   and how far they lie `apart`, `shrinks`, how large the greatest of a band are beside those below, `light` beside the earth, `kind` of `STONE_KINDS`, `seed`.
 * @param {number} [lot.seed=0] Another seed strays another way.
 * @returns {{ areas: object[], cover: object[], rows: object[], seams: object[], within: number[][] }} `areas` of the laid ground, `cover` for `areas` of `createNaturalCover`, `rows` for `ways` of `plantWays`,
 *   `seams` for `buildRockOutcrop`, and `within`, the outline of the part where nothing stands.
 */
export function bareLot({
  at,
  outline = spot(at, 1, at[0] * 3 + at[1]),
  earth = 0xb3a58e,
  shades = 1,
  patches = [],
  grown = [],
  wheels = [],
  runs = [],
  scree,
  turf = LOT_TURF,
  cover = {},
  weeds = LOT_WEEDS,
  seed = 0,
}) {
  const points = roundAbout(outline),
    tongue = (inset, reach, own) => (at ? spot(at, 1 - inset * WITHIN, own) : raggedOutline(points, { inset, reach, seed: own })),
    soil = (share, on) => ({ surface: 'soil', colour: shaded(earth, share), wear: 0.72, seed: 0, points: on });
  return {
    areas: [
      ...(turf ? [{ ...turf, points: insetPolygon(points, -AROUND) ?? points }] : []),
      ...TONGUES.filter(([inset], i) => at || !i || insetPolygon(points, inset)).map(([inset, share, reach], i) =>
        soil(1 - (1 - share) * shades, tongue(inset, reach, seed * 7 + i + 1)),
      ),
      ...patches.flatMap(([x, z, radius, light], i) =>
        RINGS.map((share, k) => soil(1 + ((light - 1) * (k + 1)) / RINGS.length, spot([x, z, radius], share, seed * 11 + i * 3 + k))),
      ),
      ...runs.flatMap((run, i) => fan(run, earth, seed * 17 + i * 5 + 1)),
      ...wheels.flatMap((line, i) => wheelMarks(line, i, earth)),
      ...grown.flatMap((place, i) => tufts(place, seed * 50 + i * 10 + 3)),
    ],
    cover: [
      { ...LOT_COVER, ...cover, points },
      ...grown.map(([x, z, radius]) => ({ x, z, radius, soft: radius, worn: 0.2, dry: 0.45, tones: { straw: 0x8a8755 } })),
    ],
    rows: [{ line: [...points, points[0]], width: 0, plants: weeds }],
    seams: scree ? screeOn(points, scree, earth) : [],
    within: at ? spot(at, 0.6, seed) : (insetPolygon(points, 3.5) ?? points),
  };
}

/**
 * What makes a cut bank broken and not a plane: humps of earth, gullies the rain dug, and lumps all over. To be added to the height of the land; at the outline it has run out to nothing, so that
 * a kerb or a path beside it keeps its height.
 * @param {object} face
 * @param {number[][]} face.outline Where the ground is broken, `[x, z]`, metres.
 * @param {number[][]} [face.humps=[]] `[x, z, radius, how high]`, metres; below nought, a hollow.
 * @param {{ line: number[][], width: number, deep: number }[]} [face.gullies=[]] The middle of each, its breadth and its depth, metres.
 * @param {number} [face.rough=0.4] How far the lumps rise and fall about the slope, metres.
 * @param {number} [face.lump=5] How far it is from one lump to the next, metres: no less than twice the cell the ground is held in.
 * @param {number} [face.fade=4] Metres in from the outline over which it comes to its full height.
 * @param {number} [face.seed=1]
 * @returns {(x: number, z: number) => number} Metres to add; 0 outside.
 */
export function brokenRelief({ outline, humps = [], gullies = [], rough = 0.4, lump = 5, fade = 4, seed = 1 }) {
  const rim = [...outline, outline[0]],
    [x0, x1, z0, z1] = [0, 1].flatMap(k => [Math.min(...outline.map(p => p[k])), Math.max(...outline.map(p => p[k]))]);
  return (x, z) => {
    if (x <= x0 || x >= x1 || z <= z0 || z >= z1 || !insidePolygon(outline, x, z)) return 0;
    let up = rough * 2 * (fbm(x / lump, z / lump, 2, seed) - 0.5);
    for (const [hx, hz, radius, high] of humps) up += high * sstep(radius, 0, Math.hypot(x - hx, z - hz));
    for (const { line, width, deep } of gullies) up -= deep * sstep(width / 2, 0, lineDistance(line, x, z));
    return up * sstep(0, fade, lineDistance(rim, x, z));
  };
}
