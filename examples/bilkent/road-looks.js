/**
 * How each road of the campus looks at its kerbs and down its middle: which lines are painted on it, what its pavements and medians are laid with, where its humps lie. By street view of
 * 2014 to 2021; the kinds are the engine's.
 * @module
 */
import { stopsAtKerbs } from 'roamwright/geometry/ground/beside-roads.js';
import { nearestOnWays } from 'roamwright/geometry/towns/way-places.js';
import { dressKerbs, stretchesAlike } from 'roamwright/geometry/ground/kerb-side.js';
import { markSeed, roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { hatchedCorner, roadHump } from 'roamwright/geometry/ground/road-symbols.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createNotedAnswers } from 'roamwright/math/numbers/noted-answers.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { hasPaintedRing, isReservation } from './center/avenue.js';
import { HOUSES } from './data/houses.js';
import { CHARGING_BAYS } from './data/map.js';
import { forecourtMarks } from './ee-forecourt.js';
import { GREENS } from './data/mosque-way.js';
import { MOWN } from './data/planting.js';
import { TERRACE } from './mosque/site.js';
import { byLibrary, FAR_ROADS, ROUND_ROADS, roadSheet } from './outskirts.js';

/** Metres a kerb stands over the road; all roads and car parks lie so much lower than the land. */
export const KERB = 0.13;
/** Metres across the stone along it, which lies behind the asphalt's edge. */
export const KERB_WIDTH = 0.18;
/** The asphalt: old, paled by sun and dust, and how bright it shows through worn paint. */
export const ASPHALT = { surface: 'asphalt', rise: -KERB, wear: 0.85, seed: 0, colour: 0xc2bfb7, group: 'road' };
/** How every line and symbol on that asphalt lies and looks: on the road, not on the land, half worn off, the pale asphalt showing through. */
export const PAINT = { rise: -KERB, under: 0.6, wear: 0.24, colour: 0xfbf9f2 };
/** The yellow of kerb lines and humps, sRGB, as the sun has bleached it on the photographs. */
export const YELLOW = 0xffd982;

// The island at the west car park has an asphalt footway edged with a grey strip and a planted half.
// The dry earth beside the southern lot runs up to its first bays.
export const RESEARCH_VERGES = [
  { surface: 'grass', colour: 0x827e54, wear: 0.75, seed: 4, points: readMapLine('-195,135 -193.2,135 -188.3,175.4 -189.8,175.3') },
  {
    surface: 'asphalt',
    colour: 0xb2aba0,
    wear: 0.55,
    width: 1.65,
    line: readMapLine('-195.8,135 -190.1,175.8'),
    edge: { width: 0.09, colour: 0xada496 },
  },
  { surface: 'flags', colour: 0x8d8c89, width: 0.27, line: readMapLine('-196.25,135 -190.55,175.8') },
  { surface: 'soil', colour: 0xb3a28b, wear: 0.84, points: readMapLine('-183.2,215.5 -180.8,215.5 -177.3,237 -180.9,237') },
];

/** The six-sided pavers of the medians and of the walks along 8. Cadde: the row of `fans` the setts of seed 8 are laid by. */
export const HEXAGONS = { pattern: 'hexagons', sett: 0.23, joint: 0.007, dark: 0.42, relief: 0.003, spread: 0.2, hues: 0.35, moss: 0.5 };
/** Cast pavers of 11 by 22 cm that hold one another by a step in their long sides: the row of `fans` for seed 9. */
export const INTERLOCKED = {
  pattern: 'interlocked',
  sett: 0.112,
  joint: 0.006,
  dark: 0.36,
  relief: 0.003,
  spread: 0.16,
  hues: 0.25,
  moss: 0.35,
};
const PAVERS = { surface: 'setts', seed: 8, colour: 0xd0ccbf, wear: 0.6, group: 'paving' },
  /** The cast pavers that hold one another, on the island where the way from A to V crosses 8. Cadde (south-middle/57): the row of `fans` for seed 9. */
  LOCKED = { ...PAVERS, seed: 9, colour: 0xb8ab98, wear: 0.7 },
  LOCKED_AT = readMapLine('125,167'), // a place on each of them
  /** The island before the west door of EE is a bed (north/25). */
  PLANTED = { surface: 'soil', colour: 0x6b5642, wear: 0.5, seed: 0 },
  PLANTED_AT = readMapLine('110.8,-335'),
  STONE = { width: 0.1, colour: 0x8d857b },
  WALKS = {
    // white and grey marble-like slabs, west of the west road
    marble: { surface: 'flags', colour: 0xcfccc4, wear: 0.4, seed: 5, group: 'paving', width: 2, edge: { width: 0.12, colour: 0xc2beb5 } },
    // grey ones, with a row of pale ribbed tiles for who cannot see
    led: { surface: 'flags', colour: 0xa7a49c, wear: 0.4, seed: 2, group: 'paving', width: 2, edge: STONE, strip: { surface: 'flags', seed: 3, colour: 0xd2cec3, wear: 0.4, width: 0.32 } }, // prettier-ignore
    dark: { surface: 'asphalt', colour: 0xa19e95, wear: 0.5, seed: 0, group: 'paving', width: 1.6, edge: STONE },
    hexagons: { ...PAVERS, width: 2, edge: STONE },
    slabs: { surface: 'flags', colour: 0xa29c92, seed: 1, wear: 0.55, group: 'paving', width: 1.7, edge: STONE },
  },
  WHITE_EDGE = { width: 0.17, inset: 0.2, wear: 0.26, colour: PAINT.colour },
  YELLOW_EDGE = { width: 0.24, inset: 0.18, colour: YELLOW, wear: 0.24 },
  // along the kerbs where nobody may stop
  YELLOW_BAND = { width: 0.3, inset: 0.12, colour: YELLOW, wear: 0.24 },
  // grit and dust that the rain leaves at the kerb's foot
  GUTTER = { width: 0.19, colour: 0xd2c6ae, wear: 0.66 };

/** @param {number[]} at `[x, z]`, metres. @returns {boolean} Whether it lies among the houses of the staff in the north. */
export const isOfStaff = ([x, z]) => x > -60 && x < 330 && z < -555 && z > -960;
const STAFF_STREETS = ['1,-623', '60,-681', '161,-693']; // where the two that have pavements begin on the map, and the one behind the school

const DASHES = { width: 0.13, dash: [2.4, 4.2], wear: 0.26 },
  YELLOW_DASHES = { width: 0.15, dash: [2.2, 3.1], colour: YELLOW, wear: 0.2 },
  /** What each kind of road has: `right` and `left` at its kerbs as its line runs, `middle` between its lanes. */
  LOOKS = {
    // the two carriageways west of the campus, and the same farther south, where nobody may stop
    west: { right: { paint: WHITE_EDGE, walk: WALKS.marble }, left: { paint: YELLOW_EDGE }, middle: DASHES },
    southWest: { right: { paint: YELLOW_BAND, walk: WALKS.led }, left: { paint: YELLOW_EDGE }, middle: DASHES },
    eighth: { right: { paint: WHITE_EDGE, walk: WALKS.hexagons }, left: { paint: YELLOW_EDGE }, middle: DASHES },
    // 1609. Sokak: yellow dashes down the middle; under the pines its northern side has no pavement
    ridge: { right: { paint: WHITE_EDGE, walk: WALKS.dark }, left: { paint: WHITE_EDGE, walk: WALKS.slabs }, middle: YELLOW_DASHES }, // prettier-ignore
    grove: {
      right: { paint: WHITE_EDGE },
      left: { paint: WHITE_EDGE, walk: WALKS.dark },
      middle: YELLOW_DASHES,
    },
    // among the staff's houses in the north: the street with a pavement to both sides, and the narrow lanes without lines or pavements
    staff: { right: { paint: WHITE_EDGE, walk: WALKS.dark }, left: { paint: WHITE_EDGE, walk: WALKS.slabs }, middle: DASHES },
    staffLane: { right: {}, left: {}, middle: null },
    homes: { right: { paint: WHITE_EDGE, walk: WALKS.slabs }, left: { paint: WHITE_EDGE, walk: WALKS.slabs }, middle: null },
    // round the grass field: a kerb and no line at it, the walk on the side of the car parks (south-middle/106, 119)
    ring: { right: {}, left: { walk: WALKS.slabs }, middle: DASHES },
    // behind the gates of the offices, the hotel and the works: a kerb, and neither lines nor walk
    drive: { right: {}, left: {}, middle: null },
    // the way in from the eastern gate: a walk of asphalt before the fence, and yellow lines round the islands of its circle
    gate: { right: { paint: WHITE_EDGE, walk: WALKS.dark }, left: { paint: YELLOW_EDGE }, middle: null },
    gateLane: { right: { paint: YELLOW_EDGE }, left: { paint: YELLOW_EDGE }, middle: null },
    halfRing: { right: {}, left: {}, middle: DASHES },
    inner: { right: { paint: YELLOW_BAND, walk: WALKS.dark }, left: { paint: WHITE_EDGE }, middle: YELLOW_DASHES }, // prettier-ignore
    outer: {
      right: { paint: WHITE_EDGE, walk: WALKS.dark },
      left: { paint: WHITE_EDGE },
      middle: { width: 0.12, dash: [3, 5], wear: 0.55 },
    },
  };

/**
 * The name of what a road looks like.
 *
 * @param {{ name?: string, width: number, line: number[][], isLane?: boolean, isAvenue?: boolean, drive?: number }} road A row of `ROUND_ROADS`.
 * @returns {string | null} A key of {@link LOOKS}; null for parking lanes and the avenue, which has its own paving, planting and lamps.
 */
export function classOf(road) {
  if (road.isLane || road.isAvenue || byLibrary(road)) return null;
  const { name = '', width, line } = road;
  const [x, z] = line[line.length >> 1];
  if (name.startsWith('Prof')) return z > -95 && z < 480 ? 'southWest' : 'west';
  if (name === '1608. Cadde' || (width === 7 && x > 90)) return 'eighth';
  if (name === '1609. Sokak') return z < -362 ? 'grove' : 'ridge';
  if (name === '1610. Sokak') return 'homes';
  if (line.every(isOfStaff)) return STAFF_STREETS.includes(`${Math.round(line[0][0])},${Math.round(line[0][1])}`) ? 'staff' : 'staffLane';
  return x > 80 && z < 160 && z > -640 ? 'inner' : 'outer';
}

const through = ROUND_ROADS.filter(road => !road.isLane),
  streets = through.filter(road => classOf(road)),
  approaches = ROUND_ROADS.filter(road => road.hasCrossing || !road.isLane),
  gritty = Object.fromEntries(
    Object.entries(LOOKS).map(([name, { right, left }]) => [
      name,
      { right: { gutter: GUTTER, ...right }, left: { gutter: GUTTER, ...left } },
    ]),
  ),
  // beside the carriageways that come up from the south there is asphalt
  northbound = Object.fromEntries(['west', 'southWest'].map(name => [name, { ...gritty[name].right, walk: WALKS.dark }])),
  lookOf = (road, side) => {
    const name = classOf(road) && (road.look ?? classOf(road)); // the look may be told in its own row
    if (!name) return null;
    const isUp = road.line[0][1] > road.line.at(-1)[1];
    return (isUp && side > 0 && northbound[name]) || gritty[name][side > 0 ? 'right' : 'left'];
  },
  houseAt = createOutlineField(HOUSES.map(({ line }) => readMapLine(line)));

// Along the lodging roads the concrete is cast in broad panels, with a narrow stone at the lawn (north/35, 64, 121).
const panel = {
    surface: 'flags',
    seed: 4,
    colour: 0xdad8cc,
    wear: 0.35,
    group: 'paving',
    width: 1.55,
    edge: { width: 0.1, surface: 'granite', colour: 0xd4cbb9 },
  },
  marketPanel = { ...panel, colour: 0xcfcbbe },
  terrace = { ...WALKS.dark, edge: { width: 0.09, colour: YELLOW } };

// Beside the bed and the bays; the paving at the foot of the wide steps lies between them.
const isByForecourt = z => (z > -353 && z < -334.7) || (z > -319.6 && z < -297);

// Keep the road intact for driving and paint. Only the finishes beside it change at the car park and the fork in the pines.
function northernWalks(road) {
  const { name, line, width } = road;
  if (name === '1610. Sokak' && road.isOneWay) return [];
  if (name === '1609. Sokak' && (line[0][0] < 80 || line[0][1] > -250)) return [];
  if (!['1598. Cadde', '1609. Sokak', '1610. Sokak'].includes(name)) return [];

  const kind = classOf(road),
    base = gritty[kind],
    walk = name === '1598. Cadde' ? marketPanel : panel,
    both = { left: { ...base.left, walk }, right: { ...base.right, walk } },
    left = { ...both, right: { ...base.right, walk: null } },
    right = { ...both, left: { ...base.left, walk: null } },
    park = { ...both, right: { ...base.right, walk: terrace } },
    byForecourt = { ...both, right: { gutter: GUTTER } };
  return stretchesAlike(line, (x, z) => {
    // past the shed to the market, and no walk nor yellow line at the forecourt of EE and its car park (north/48, 83, 23, 88, 90)
    if (name === '1598. Cadde') return x < 198 ? left : isByForecourt(z) ? byForecourt : both;
    if (name === '1609. Sokak') return kind === 'grove' ? left : both; // north/53, 121
    if (z > -493.5) return right; // pine wood south of the fork (north/65)
    return z < -655 && x < 105 ? park : both; // north/74, 78
  }).map(({ line, kind }) => ({ line, width, sides: kind }));
}

/** The same side of the same road for the paving and for people on foot. */
export const NORTHERN_WALKS = new Map();
for (const road of through) {
  const parts = northernWalks(road);
  if (parts.length) NORTHERN_WALKS.set(road, parts);
}

const STEEP = 0.24; // of the ground across a pavement, past which there is none
let dressed = null;
/**
 * What follows the kerbs of all roads: worked out once.
 *
 * @param {(x: number, z: number) => number} [heightAt] The ground as it is levelled, metres; asked for the first time alone.
 * @param {ReturnType<typeof createNotedAnswers>} [noted] Which kerbs go round a reservation, and where a pavement may lie, as it was written down for that ground (`worked.js`).
 * @param {boolean} [isAnew=false] Whether it is worked out again.
 * @returns {ReturnType<typeof dressKerbs>}
 */
export function kerbSides(heightAt, noted = createNotedAnswers(), isAnew = false) {
  if (isAnew) dressed = null;
  return (dressed ??= dressRoads(heightAt, noted.ask));
}

function dressRoads(heightAt, ask) {
  const sides = dressKerbs({
    ...{
      kerbs: roadSheet().kerbs.filter(line => !hasPaintedRing(line) && !ask(() => isReservation(line))),
      roads: through.flatMap(road => NORTHERN_WALKS.get(road) ?? [road]),
      lookOf: (road, side) => (road.sides ? road.sides[side > 0 ? 'right' : 'left'] : lookOf(road, side)),
      rise: -KERB,
      island: PAVERS,
    },
    isOpen: (x, z) =>
      ask(() => {
        if (houseAt(x, z) >= 0) return false;
        if (!heightAt) return true;
        const slope = Math.hypot(heightAt(x + 0.8, z) - heightAt(x - 0.8, z), heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) / 1.6;
        return slope < STEEP;
      }),
  });
  for (const island of sides.islands)
    for (const [look, places] of [
      [LOCKED, LOCKED_AT],
      [PLANTED, PLANTED_AT],
    ])
      if (places.some(([x, z]) => insidePolygon(island.points, x, z))) Object.assign(island, look);
  return sides;
}

/**
 * The road nearest to a place, and how it runs there.
 *
 * @param {number} x @param {number} z Metres. @param {number} [reach=6] Metres it may be away.
 * @returns {{ x: number, z: number, way: number[], over: number[], half: number, road: object } | null} The place on its middle, `over` the way across it to its right, `half` from there to the kerb, nearly.
 */
export const roadAt = (x, z, reach = 6) => nearestOnWays(approaches, [x, z], reach);
const ways = [...ROUND_ROADS, ...FAR_ROADS];
/** The same on any way cars go, the lanes of the car parks and of the yards too, and the roads that lead away. @type {(x: number, z: number, reach?: number) => ReturnType<typeof roadAt>} */
export const wayAt = (x, z, reach = 6) => nearestOnWays(ways, [x, z], reach);

/** Humps, `x,z`: rows of dashes in white and yellow, and tables with yellow stripes. */
export const HUMPS = {
  dashes: '214.6,148.8 214.6,153 175.5,154.8 61,-385 -7,-300 -18,-300 118,250 107,250 143,-434 38,-468',
  stripes: '113,-292 111,-560 90,-667 97,-727 116.5,-241 109.5,-475 157,-425 33,-399 97,-536 24.5,-454.5 120,-611',
};
const humps = () =>
  Object.entries(HUMPS).flatMap(([form, places]) =>
    readMapLine(places).flatMap(([x, z]) => {
      const here = wayAt(x, z, 5);
      if (!here) return [];
      const [from, to] = [-1, 1].map(side => {
        const far = here.half - 0.35;
        return [here.x + here.over[0] * far * side, here.z + here.over[1] * far * side];
      });
      return roadHump({ from, to, form, ...PAINT, deep: form === 'stripes' ? 4.6 : 2.2, colours: [0xe2dfd4, YELLOW] });
    }),
  );

// White ladders at the foot of the path, diagonal hatching in the turning spaces. Across
// 1598 a yellow band protects the long concrete refuge (around/42, 93, 97).
const RIDGE_WHITE = { ...PAINT, colour: 0xedeae3, wear: 0.18, width: 0.1 };
const RIDGE_MARKS = [
  ...hatchedCorner({ ...RIDGE_WHITE, points: readMapLine('192.85,-265.6 197.55,-265.6 198.35,-256.3 194.1,-255.7') }),
  ...hatchedCorner({ ...RIDGE_WHITE, points: readMapLine('204.4,-199.6 209.25,-200.5 209.55,-194.6 204.45,-194.5') }),
  ...hatchedCorner({ ...RIDGE_WHITE, points: readMapLine('205.1,-170.4 210.3,-170.57 210.32,-169.75 205.13,-169.58'), slant: Math.PI / 2 }),
  ...hatchedCorner({ ...RIDGE_WHITE, points: readMapLine('205.6,-162.2 210.8,-163.2 212.1,-159 208.55,-156.4') }),
  ...hatchedCorner({ ...RIDGE_WHITE, points: readMapLine('217.8,-167.45 222.95,-167.85 225.15,-164 219.9,-163.1') }),
  ...hatchedCorner({ ...RIDGE_WHITE, points: readMapLine('216.45,-196.2 217.45,-196.22 218.1,-176.25 217.1,-176.22'), colour: YELLOW }),
  {
    surface: 'flags',
    seed: 1,
    wear: 0.48,
    colour: 0xc3bfb6,
    rise: 0,
    points: readMapLine('217.75,-196.4 221.9,-196.5 222.45,-176 218.4,-175.9'),
    edge: { width: 0.19, surface: 'granite', colour: 0xb6afa3 },
  },
];

// The drive to the low houses by Engineering is laid with ribbed pavers; yellow slants keep its corner free, and a white line begins the first bay (north/54, 121).
const DRIVE_PAINT = { ...PAINT, wear: 0.2 };
const HOUSE_DRIVE = [
  {
    ...{ ...PAVERS, seed: 6, colour: 0xb9b2a3, rise: -KERB, group: 'road', edge: false },
    points: readMapLine('96.6,-362.4 99.4,-362.05 118.9,-362.05 118.9,-357.2 101.6,-357.2 100,-359.4'),
  },
  ...hatchedCorner({
    ...{ ...DRIVE_PAINT, every: 1.25, slant: Math.PI / 2, colour: YELLOW },
    points: readMapLine('102,-361.95 98.6,-361.95 95,-362.55 96.8,-360.4 102,-360.4'),
  }),
  ...roadMarks([{ ...DRIVE_PAINT, line: readMapLine('102.1,-361.95 102.1,-360.4 104.6,-360.4'), width: 0.13 }]),
];

// Where nobody may stand before MA's steps: slanted yellow bars from the kerb (south-middle 49).
const BEFORE_MA = roadMarks(
  [190.4, 192.9, 195.4, 197.9, 200.4, 202.9].map(z => {
    const kerb = 113.45 - (z - 190) * 0.085;
    return { ...PAINT, line: [[kerb, z], [kerb + 1.9, z + 1.3]], width: 0.16, colour: YELLOW, wear: 0.35 }; // prettier-ignore
  }),
);

/**
 * What is painted on the roads.
 *
 * @param {(road: object, spare: number) => (x: number, z: number) => boolean} isAlone Whether a place on a road is clear of every other road by so many metres.
 * @param {{ x: number, z: number, way: number[], over: number[], half: number, road: object }[]} crossings Where people cross.
 * @returns {object[]} Areas over those of the roads.
 */
export function paintedOnRoads(isAlone, crossings) {
  return [
    // two tracks that wheels have worn in every lane; the side drives have their own asphalt (`around/side-drives.js`)
    ...streets.flatMap(road =>
      road.width < 5.5 || road.isDrive ? [] : openParts(road.line, isAlone(road, 0.3)).map(line => ({ ...ASPHALT, line, width: 6.2, seed: 2, follows: true, edge: false })),
    ),
    ...streets.flatMap(road => {
      // The broken yellow line stops where 1598 becomes a parking aisle below the ridge.
      const { middle } = LOOKS[road.look ?? classOf(road)];
      if (!middle || road.width < 5.5) return [];
      const isOpen = isAlone(road, 0.6),
        parts = middle.dash ? [road.line] : openParts(road.line, isOpen);
      return parts
        .flatMap(line => roadMarks([{ ...PAINT, ...middle, line, ends: road.name === '1598. Cadde' ? [0, 58] : undefined }]))
        .filter(({ line }) => !middle.dash || line.every(([x, z]) => isOpen(x, z)));
    }),
    ...roadMarks([
      { ...PAINT, line: [[-187.8,174.1],[-184,173.6]], width: 0.19, colour: YELLOW },
      { ...PAINT, line: [[-188.95,192.3],[-187.25,187.4],[-186.45,185]], width: 0.14 },
      { ...PAINT, line: [[-183.2,213.1],[-180.3,213.4]], width: 0.18, colour: YELLOW },
    ]),
    ...BEFORE_MA,
    ...kerbSides().marks.map(mark => ({ ...mark, seed: markSeed(PAINT.under) })),
    // a line to stop at before each crossing, on the side one comes from
    ...crossings.flatMap(({ x, z, way: [ux, uz], over: [ox, oz], half, road }) =>
      (road.isOneWay ? [[-1, -1, 1]] : [[-1, 0.06, 1], [1, -1, -0.06]]).map(([behind, from, to]) => {
        const at = share => [x + ux * behind * 3.1 + ox * share * (half - 0.5), z + uz * behind * 3.1 + oz * share * (half - 0.5)];
        return roadMarks([{ ...PAINT, line: [at(from), at(to)], width: 0.32 }])[0];
      }),
    ),
    ...RIDGE_MARKS,
    ...CHARGING_BAYS.map(line => ({ ...PAINT, surface: 'marking', colour: 0xa9b39c, wear: 0.3, points: readMapLine(line), edge: false })),
    ...HOUSE_DRIVE,
    ...forecourtMarks(PAINT, YELLOW),
    ...humps(),
  ]; // prettier-ignore
}

const mown = createOutlineField([
  ...MOWN.map(readMapLine),
  TERRACE.points,
  ...[GREENS.founder, GREENS.wedge, ...GREENS.islands].map(readMapLine),
]);
/** @type {(x: number, z: number) => boolean} Whether a place lies on a verge that is kept mown (`MOWN`). */
export const isMown = (x, z) => mown(x, z) >= 0;

/**
 * What of a line lies clear, in one piece from one end to the other of each part.
 * @param {number[][]} line `[x, z]` points. @param {(x: number, z: number) => boolean} isOpen
 * @returns {number[][][]}
 */
export function openParts(line, isOpen) {
  const parts = [[]];
  for (const { at, isOff } of stopsAtKerbs(line, (x, z) => !isOpen(x, z)))
    if (isOff) parts.at(-1).push(at);
    else if (parts.at(-1).length) parts.push([]);
  return parts.filter(part => part.length > 1);
}
