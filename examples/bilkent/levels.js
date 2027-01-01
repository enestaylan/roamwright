/**
 * How high every place of the campus lies. The height file is smooth and knows no step, so the flights of steps, which are counted, and the places
 * known to be level hold, and the slopes between them share out what is left.
 * @module
 */
import { HEIGHTS as MOSQUE_HEIGHTS } from './data/mosque-way.js';
import { fillGap, inOneFall, leadToWays, splitAtSteps } from 'roamwright/geometry/ground/fitted-ways.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { besideRoads, movedOffRoads, stopsAtKerbs } from 'roamwright/geometry/ground/beside-roads.js';
import { gradeRoads, roadHeights } from 'roamwright/geometry/ground/graded-roads.js';
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { gradeWays } from 'roamwright/geometry/ground/graded-ways.js';
import { evenedLand, levelLots, lotHeights } from 'roamwright/geometry/ground/level-lots.js';
import { flightsAlong, guardFlight, stairJunctions } from 'roamwright/geometry/ground/outdoor-flight.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { holdHeights } from 'roamwright/geometry/maps/held-heights.js';
import { createRasterGround } from 'roamwright/geometry/maps/map-heights.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { readPackedLines } from 'roamwright/math/plane/packed-lines.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { CAMPUS, COUNTRY, SURROUNDS } from './data/heights.js';
import { UPPER_COURT } from './data/food-terrace.js';
import { HOUSES } from './data/houses.js';
import { SLOT_PINS } from './around/slot-path.js';
import { cutRelief } from './around/west-bank.js';
import { BEDS, DEAN_PARK, LAWNS, PARKING, STEPS, WATERS } from './data/map.js';
import { WALK_STEPS } from './data/promenade.js';
import { LOT_HEIGHTS, STREETS } from './data/worked.js';
import { SLOPE_LEVELS } from './lojmans/slope-levels.js';
import { STREET_LEVELS } from './lojmans/street-levels.js';
import { NEAR_ROADS, roadSheet } from './outskirts.js';
import { TERRACE } from './mosque/site.js';
import { APPROACHES } from './odeon/figures.js';
import { PADS } from './stops.js';
import { WALKS } from './walks.js';

const RISER = 0.155, // metres of a step
  LONG = 9, // metres past which a flight has landings, and climbs what the land does
  EDGE = 70, // metres inside the campus's heights over which they take over from the country's
  DOOR = 1.2, // metres from a wall at which a path ends at that house
  NEAR = 1.5, // metres the land may miss a ground floor by, for its paths to end on it
  STEEP = 0.13; // the slope from which on a path to a door has steps

/**
 * What lies between the beds from the forecourt of the library to the art faculty: paving, though the map has only the paths over it. Steps there go from
 * bed to bed.
 */
export const PRECINCT = readMapLine(
  '-19,-81.5 -9.6,-77 -4.9,-91.3 -3.9,-98.9 -0.8,-116 5.4,-116 5.2,-100.2 22.6,-100.2 27,-101.5 34.5,-104.5 45.4,-103.4 48.6,-97.4 49.4,-79.9 64,-78.8 104.6,-75.7 104,-61.6 94,-60.5 37,-60 40.5,-38 38.8,5 36.5,28 33,33 13,32 12,48 19,55 29.6,57 28,66.5 0,65.4 -4.3,75.5 -5.6,104 -3,112.5 16,113.4 16,118.6 2.2,119 0.4,203.5 -4,206 -5.5,258 11.5,265.5 34,271 33.4,300 26.5,304 2,304.5 -3.5,322 -8,332 -16,342 -23,359 -41,361 -46,346 -44,300 -41.5,268 -35,228 -36.5,201 -34.8,188 -34,170 -46,166 -58.5,157 -66.5,146 -68.6,130.5 -73,125.3 -83,123.4 -81.6,115 -75,102 -59.6,91.5 -55.5,84.5 -54,65.8 -114,63 -114,55.4 -61,53.6 -60.5,45 -63.8,34 -71,25 -74,18 -100,-10.5 -98,-15 -72,8.6 -56,10.3 -55,0 -51.4,-9 -45.5,-15.8 -33.2,-21.6 -31.8,-57 -31,-66.5',
);

/** Places known to be level: the main square, the round terrace behind its pool, the planted walk, the café tables, the science fountain's floor, the art court, the bays before the student deans, those by EE's east stair and the Odeon's forecourt. Metres, the square is 0; what else a row has is as `grades` of `workedHeights`. */
export const LEVELS = [
  { name: 'square', y: 0, points: readMapLine('-53.5,11.5 -52.4,51.8 -10,51.4 -7.2,11.5') },
  {
    name: 'terrace',
    y: 1.24,
    points: bentOutline(readMapLine('-54,56 -54,64.6 -12,66 -12,56 -19.5,56 -19.6,48.6 -22.4,42.6 -30,37.9 -38,41.2 -42.2,48.4 -42.6,56'), {
      straight: 9.5,
    }),
  },
  // The lawn before B lies almost as high as the wall that holds it along the square (south-middle/23 and 66): it falls to the paving's own height behind the wall.
  { name: 'lawn before B', y: 0.55, points: readMapLine('-60,20 -56,20 -56,51 -60,51'), blend: 2 },
  // Keep the four recesses for benches at the level of the water walk, out to the scalloped kerb.
  { name: 'walk', y: 2.36, points: readMapLine('-38.9,67.8 -40.2,95 -27,95 -26.3,67.8') },
  // Carry the upper landing under the tables to the next ground points. A separate slab leaves a lip across the square.
  { name: 'Coffee Break', y: 2.67, points: readMapLine('-20.5,93.5 -20.5,110.5 -13.5,110.5 -13.5,105 -11.5,105 -11.5,93.5'), firm: true },
  { name: 'science', y: 3.5, firm: true, points: readMapLine('-46.5,121 -20,121 -18.4,135 -20,150 -28,150 -46,143') },
  // Dug as deep as the foot of the walls about it: its driveway comes down to it, and the sills of the ground floor stay clear.
  { name: 'dean', y: -22.5, points: readMapLine(DEAN_PARK), first: true, flat: 2.4, blend: 5, bank: 1.6 },
  // The bottom tread shares its grade with both parking aisles. Hold the grid points on either side of its toe.
  { name: 'stairFoot', y: -29.72, points: readMapLine('189.9,-334.1 192.1,-334.1 192.1,-319.9 189.9,-319.9'), first: true, blend: 2 },
  { name: 'stairApron', y: -29.83, points: readMapLine('193,-334.1 195,-334.1 195,-319.9 193,-319.9'), first: true, blend: 2 },
  { name: 'stairApproach', y: -29.94, points: readMapLine('195,-334.1 197,-334.1 197,-319.9 195,-319.9'), first: true, blend: 2 },
  // The few bays by the foot of EE's east stair lie as low as the road, under the planted bank (north/89).
  { name: 'stairPark', y: -29.95, points: readMapLine('186.2,-341.6 192,-341.8 192,-333.6 186.2,-333.6'), blend: 1.6 },
  // The bank behind the ivied fence rises at once, so that its shrubs are seen over it (north/89).
  { name: 'stairBank', y: -28.75, points: readMapLine('181.4,-335.6 183.7,-335.6 183.7,-344.8 181.4,-344.8'), blend: 1.3 },
  // The wall of the raised lawn ends at the same setts as the lowest curved tread (south-middle 01, 58 and 137).
  // Carry that level to the grid points under the stair. Otherwise all three rings pull the open paving uphill.
  {
    name: 'art court',
    points: readMapLine('-44,323 -28,323 -23,326 -16,332 -16,360 -46,360 -46,347'),
    y: UPPER_COURT,
    firm: true,
  },
  ...APPROACHES,
];

const smooth = grid => createRasterGround(grid, { noise: null, shape: { relief: 0 } }).heightAt,
  // each grid with the ground it covers, the finest first
  grids = [CAMPUS, SURROUNDS, COUNTRY].map(grid => {
    const { x0, z0, columns, rows, spacing } = grid,
      [x1, z1] = [x0 + (columns - 1) * spacing[0], z0 + (rows - 1) * spacing[1]];
    return { heightAt: smooth(grid), x0, z0, x1, z1 };
  }),
  clampTo = (value, from, to) => Math.max(from + 1, Math.min(to - 1, value));

// The campus's own grid, and from the edge of each on the next coarser one.
function fileHeight(x, z) {
  let [height, left] = [0, 1];
  for (const { heightAt, x0, z0, x1, z1 } of grids.slice(0, -1)) {
    const share = sstep(0, EDGE, Math.min(x - x0, x1 - x, z - z0, z1 - z));
    if (share > 0) height += left * share * heightAt(x, z);
    left *= 1 - share;
    if (left <= 0) return height;
  }
  const { heightAt, x0, z0, x1, z1 } = grids.at(-1);
  return height + left * heightAt(clampTo(x, x0, x1), clampTo(z, z0, z1));
}

/**
 * The bare land as the height files have it, but for the slope east of the staff's houses, whose terraces they have smoothed away.
 * @param {number} x Metres east. @param {number} z Metres south.
 * @returns {number} Metres over the square.
 */
const terracedLand = holdHeights(
  fileHeight,
  [...SLOPE_LEVELS, ...STREET_LEVELS].map(({ line, y }) => ({ line: readMapLine(line), y })),
  { reach: 40 },
);

// The raster spans the whole bank in one cell. The garden lies two storeys below the street,
// almost level at the glass wall, rising gently towards the far crossing.
const levelledLand = workedHeights({
  heightAt: terracedLand,
  grades: [
    TERRACE,
    // the lawn before its west wall, south of the portal, as high as the bay (north/36, 93)
    {
      line: [
        [122.6, -15.12, -324.6],
        [122.6, -14.95, -311],
      ],
      width: 7,
      blend: 4,
    },
    // the bed before EE's east wall, as high as its door: the file has the bank there that the house stands in
    {
      line: [
        [178.6, -27.75, -353],
        [178.6, -27.75, -309],
      ],
      width: 6.4,
      blend: 3,
    },
    {
      line: [
        [-180, 13.06, 150],
        [-177, 13.24, 182],
      ],
      width: 3,
      blend: 6,
    },
    {
      line: [
        [-110, 5.48, 126],
        [-90, 5.48, 127],
      ],
      width: 8,
      blend: 6,
    },
    // the junction south of AB, held at its height below (`JUNCTIONS`)
    {
      line: [
        [-155, 6.2, 104],
        [-155, 7.15, 121],
        [-155, 7.3, 130],
      ],
      width: 9,
      blend: 13,
    },
    {
      line: [
        [-161.7, 7, 149],
        [-157, 7, 188],
      ],
      width: 7,
      blend: 11,
    },
    {
      line: [
        [-154, 7.1, 165],
        [-149, 7.65, 184],
        [-132, 8.6, 192],
        [-119, 9.1, 196],
      ],
      width: 9,
      blend: 11,
    },
  ],
});
/**
 * The campus grids with the terraces of the staff quarter and the garden below the research buildings.
 * @param {number} x Metres east. @param {number} z Metres south.
 * @returns {number} Metres over the square.
 */
export const bareLand = (x, z) => levelledLand(x, z) + cutRelief(x, z);

// Where roads meet at a height the land about them does not tell. A road falls evenly from bend to bend: this one brings the drive up to AB's steps, north of it.
const JUNCTIONS = [
  { x: -155.1, z: 124.3, y: 7 },
  // The two rows of 1598 lie on a shelf in the descent, not on the hillside above it.
  // Estimate its fall between the turn and the far end of the island (north/33, around/44).
  { x: 226.3, z: -143.6, y: -35 },
  { x: 239, z: -150.5, y: -36 },
  { x: 261.2, z: -163.4, y: -38 },
  { x: 274.9, z: -172.8, y: -39.85 },
];

const nearestTo = (points, x, z) =>
  points.reduce((near, [bx, bz], i) => {
    const [ax, az] = points.at(i - 1),
      [dx, dz] = [bx - ax, bz - az],
      along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(near, Math.hypot(x - ax - dx * along, z - az - dz * along));
  }, Infinity);

// The avenue meets the pale forecourt below the eight steps at G. Allow a slight fall from its 1.62 m landing to the pavement.
const ROAD_HEIGHTS = [
  { x: 126.9, z: 63.4, y: 1.38 },
  { x: 127.7, z: 74.6, y: 1.62 },
  // 1609 lies almost level before EE and falls from there at a tenth and more, easing at the junction (north/24, 53, 61); the bay before the portal is as high as the floor behind it.
  // The height file has smoothed the bank under the house into the road.
  ...[
    [118, -286.3, -13.6],
    [117.4, -291.9, -13.85],
    [115.8, -305.7, -14.4],
    [113.1, -314.2, -14.7],
    [110.2, -323.6, -15.15],
    [107.8, -330.25, -15.75],
    [105.4, -336.9, -16.5],
    [102.45, -342.55, -17.35],
    [99.5, -348.2, -18.12],
    [96.63, -352.07, -18.8],
    [93.77, -355.93, -19.29],
    [90.9, -359.8, -19.55],
    [86.7, -365.6, -19.65],
    [114.4, -321.5, -14.95],
    [114.7, -329.5, -15.1],
    [114.5, -334, -15.35],
    [111.4, -340.4, -16.25],
    [107.43, -343, -16.85],
    [103.47, -345.6, -17.55],
    // the drive to the bays of U, evenly down from the junction
    [95.27, -360.1, -19.56],
    [99.63, -360.1, -19.7],
    [104, -360.1, -20.3],
    [109.6, -360.1, -21.08],
    [115.3, -360, -21.86],
    // the ways round the car park of EB, whose floor is two metres lower
    [100.7, -308.5, -15.6],
    [86, -316.3, -15.95],
    [91, -325.5, -16.1],
  ].map(([x, z, y]) => ({ x, z, y })),
  ...MOSQUE_HEIGHTS.map(([x, z, y]) => ({ x, z, y })),
];

// What is known of the height of a point of a way: a level place, or the door of a house whose floor is known.
function pinsOf(ways, aprons = []) {
  const floors = HOUSES.filter(({ y }) => y !== undefined).map(({ y, line }) => ({ y, points: readMapLine(line) }));
  return ways.flatMap(({ line, isRoad }) =>
    line.flatMap(([x, z]) => {
      const level =
          LEVELS.find(({ points }) => insidePolygon(points, x, z)) ??
          (!isRoad ? aprons.find(({ points }) => insidePolygon(points, x, z)) : undefined),
        floor =
          level || isRoad ? null : floors.find(({ y, points }) => Math.abs(bareLand(x, z) - y) < NEAR && nearestTo(points, x, z) < DOOR),
        y = level?.y ?? floor?.y;
      return y === undefined ? [] : [{ x, z, y }];
    }),
  );
}

const LOTS = PARKING.map(line => readMapLine(line)),
  // a lane between parked cars is no carriageway of the street beside the lot, and keeps the lot's height
  isInLot = line => line.filter(([x, z]) => LOTS.some(lot => insidePolygon(lot, x, z))).length > line.length / 3;

const lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

const OFF_LAND = { told: 1.8, guessed: 1.2 }; // metres
// How far a flight climbs from its first point to its last: its own steps, up or down as it is told or as the land goes.
function riseOf({ count, climbs, line }) {
  const land = bareLand(...line.at(-1)) - bareLand(...line[0]);
  if (!count) return land;
  // the land's heights are thirty metres apart, and miss a bank; but a flight that left it by more would end in a pit
  const spare = climbs ? OFF_LAND.told : OFF_LAND.guessed;
  return Math.max(land - spare, Math.min(land + spare, count * RISER * (climbs ?? (land < 0 ? -1 : 1))));
}

// Steps of the map that a house brings with it as well: the house's own are laid, and what leads to them ends at their height.
const SAME = 2; // metres from the middle of the one to the run of the other
const middleOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  offOf = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz),
  // the map's run may be the longer one or start a little beside: what counts is whether one lies in the other
  offRun = (point, from, to) => nearestTo([from, to], ...point);
/**
 * @param {number[][]} line Steps of the map, as points `[x, z]`.
 * @param {{ from: number[], to: number[] }[]} own The flights the houses bring with them.
 * @returns {object | undefined} The one of a house that is those steps.
 */
export const ownOf = (line, own) => {
  const [a, b] = [line[0], line.at(-1)];
  return own.find(({ from, to }) => Math.min(offRun(middleOf(a, b), from, to), offRun(middleOf(from, to), a, b)) < SAME);
};

// Steps in the paving go from bed to bed, or up to a ramp beside them; where one side is open they are as broad as a place asks for.
const OPEN = 3.2, // metres to that side
  isPaved = ([x, z]) => insidePolygon(PRECINCT, x, z);
function broadSteps(stairs) {
  const outlines = [...BEDS, ...LAWNS.slice(0, 1), ...HOUSES.map(({ line }) => line), ...Object.values(WATERS)].map(line =>
    readMapLine(line),
  );
  return stairs.map(row => {
    const { line } = row;
    if (!row.count || line.length > 2 || !isPaved(middleOf(line[0], line[1]))) return row;
    return fillGap(row, { outlines, spare: 0.1, most: 7, open: Math.max(OPEN, row.width / 2) });
  });
}

/**
 * The ways of the campus, each with its line as `[x, y, z]`.
 * @param {object} [o]
 * @param {{ from: number[], to: number[], y0: number, y1: number }[]} [o.own=[]] The steps the houses bring with them.
 * @param {object[]} [o.feet=[]] Where one stands who has come out of each door that is open (`footOfDoor`): a path leads on from there, if none does.
 * @param {{points:number[][], y:number}[]} [o.level=[]] Heights and outlines of what the houses have level before them: steps that would lie wholly on one lead nowhere, and are left out.
 * @param {boolean} [o.isAnew=false] Whether the heights of the roads and the car parks are worked out, and not read as they are written down (`worked.js`).
 * @returns {{ roads: object[], levelled: number[][][], lots: object[], paths: object[], flights: object[], steps: object[] }} `levelled` the roads before they are bent, `lots` the car parks as grades, `flights` for `layGround`, `steps` their lines.
 */
export function gradeCampus({ own = [], feet = [], level = [], isAnew = false } = {}) {
  const read = (rows, more) => rows.map(row => ({ ...row, ...more, line: readMapLine(row.line) })),
    stairs = read(STEPS, { isFlight: true }),
    ends = stairs.flatMap(({ line }) => {
      const { from, to, y0, y1 } = ownOf(line, own) ?? {};
      return from ? [line[0], line.at(-1)].map(end => ({ x: end[0], z: end[1], y: offOf(end, from) < offOf(end, to) ? y0 : y1 })) : [];
    }),
    drawn = [...read(NEAR_ROADS, { isRoad: true }), ...read(WALKS), ...read(PADS, { isStop: true })],
    leadsOn = ({ line }) => !level.some(({ points }) => insidePolygon(points, ...line[0]) && insidePolygon(points, ...line.at(-1))),
    climbs = broadSteps(stairs.filter(row => leadsOn(row) && !ownOf(row.line, own))).map(row => ({ ...row, rise: riseOf(row) })),
    // where the paving is, one is on a way already
    led = leadToWays({
      doors: feet.filter(({ x, z }) => !isPaved([x, z])),
      ways: drawn,
      houses: HOUSES.map(({ line }) => readMapLine(line)),
    }),
    // the roads go first, and what comes up to them meets them where they lie
    streets = led.ways.filter(({ isRoad }) => isRoad),
    levelled = isAnew
      ? gradeRoads({
          heightAt: evenedLand({ heightAt: bareLand, lots: LOTS }),
          roads: streets.map(street => (isInLot(street.line) ? { ...street, isOneWay: false } : street)),
          pins: [...JUNCTIONS, ...ROAD_HEIGHTS, ...pinsOf(streets)],
        }).map(({ line }) => line)
      : readPackedLines(STREETS, 3),
    roads = smoothRoads(levelled.map((line, i) => ({ ...streets[i], line }))),
    onRoad = roadHeights(roads),
    lots = levelLots({
      lots: LOTS,
      heightAt: bareLand,
      roads,
      known: isAnew ? null : readPackedLines(LOT_HEIGHTS, 1).map(row => row.flat()),
    }),
    inLot = lotHeights(lots, 1),
    { isOnRoad } = roadSheet(),
    ways = [
      ...led.ways.filter(({ isRoad }) => !isRoad),
      ...led.paths.map(path => ({
        ...path,
        line: stopsAtKerbs(path.line, isOnRoad).map(({ at }) => at),
        isDoors: true,
      })),
      // steps the map has right over a road end at its kerb and go on from the other
      ...climbs.flatMap(
        row =>
          besideRoads(row.line, isOnRoad)?.map(line => ({
            ...{ ...row, line, count: undefined },
            rise: bareLand(...line.at(-1)) - bareLand(...line[0]),
          })) ?? [row],
      ),
    ],
    byRoad = [2.5, 3.5, 7].map(spare => roadHeights(roads, spare)), // a pavement along it too, and the foot of steps; and a car park's edge
    isByAsphalt = (x, z) => [-0.8, 0.8].some(off => isOnRoad(x + off, z) || isOnRoad(x, z + off)),
    // The centres of the boarding pads lie just beyond the ordinary walk. They follow the road too.
    kerbs = ways.flatMap(({ line, isFlight, isStop }) =>
      line.flatMap(([x, z]) => {
        const y = byRoad[isStop ? 2 : isFlight ? 1 : 0](x, z) ?? inLot(x, z) ?? (isFlight && isByAsphalt(x, z) ? byRoad[2](x, z) : null);
        return y === null ? [] : [{ x, z, y }];
      }),
    ),
    // The path meets the garden wall two floors below the front entrance. Pin both ends to their own slabs.
    paving = [
      { x: -179.5, z: 151.6, y: 13.06 },
      { x: -179.7, z: 190.1, y: 13.44 },
      { x: -181.3, z: 187.5, y: 13.49 },
      { x: -160.4, z: 158.6, y: 7 },
      { x: -158.6, z: 179.8, y: 7 },
      { x: -105, z: 122.7, y: 5.48 },
      { x: -109.9, z: 125.5, y: 5.48 },
      { x: -105.8, z: 180, y: 8.78 },
      // Continue the 2. Sokak verge to the head of the flight. The coarse relief spreads the bank across this landing.
      { x: 40.1, z: -680.5, y: -39.82 },
      { x: 40.66, z: -679.42, y: -39.8 },
      // Below the FF bridge. Fit the counted four and twelve rises with a level landing between and room for a walker below the slab.
      { x: -8.6, z: 370.5, y: 17.12 },
      { x: -4.7, z: 370.6, y: 14.94 },
      { x: -3.2, z: 370.6, y: 14.94 },
      { x: -0.9, z: 370.7, y: 15.56 },
      { x: 3.2, z: 370.8, y: 15.56 },
      { x: 8.2, z: 371, y: 17.42 },
      // The apron beside FF meets the next flight a metre above the smoothed bank. Take that rise on the stairs.
      { x: -10.6, z: 386.9, y: 18.72 },
      { x: -10.6, z: 388.5, y: 18.72 },
      { x: -10.6, z: 392.6, y: 20.26 },
      ...SLOT_PINS,
    ],
    pins = [...paving, ...ends.filter(({ x, z }) => onRoad(x, z) === null), ...kerbs, ...feet, ...pinsOf(ways, level)],
    graded = gradeWays({ heightAt: bareLand, ways, pins }).map(({ line }, i) => ({ ...ways[i], line })),
    // A landing shared with the next flight stays where it was surveyed if the treads still fit.
    steps = graded
      .filter(({ isFlight }) => isFlight)
      .map(row => {
        const rise = Math.abs(row.line.at(-1)[1] - row.line[0][1]),
          run = Math.max(1, Math.round(rise / RISER)) * 0.32;
        return { ...row, line: movedOffRoads(row.line, isOnRoad, 4, run) };
      }),
    // a path to a door has steps where it is steep, and is a path between them
    approaches = splitAtSteps(
      graded.filter(({ isDoors }) => isDoors),
      STEEP,
    ),
    steepLegs = approaches.steps.filter(({ line }) => !isOnRoad(...middleOf(...line.map(([x, , z]) => [x, z])))),
    // the map has steps where none are
    gradedStairs = [...steps, ...steepLegs],
    paths = [...graded.filter(({ isFlight, isDoors }) => !isFlight && !isDoors), ...approaches.paths],
    junctions = stairJunctions(gradedStairs, paths),
    flights = gradedStairs.flatMap(row => flightsOf(row, junctions)).filter(({ y0, y1 }) => Math.abs(y1 - y0) > 0.05),
    isInPaving = ({ from, to }) => isPaved(middleOf(from, to));
  return {
    ...{ roads, levelled, lots },
    paths,
    steps: gradedStairs,
    flights: [...flights.filter(flight => !isInPaving(flight)), ...inOneFall(flights.filter(isInPaving), { heightAt: bareLand })],
  };
}

function flightsOf({ line, count, width, rail, cheeks, promenade, colour = 0x9a958c }, junctions) {
  const look = guardFlight({
    ...{ width, surface: 'granite', colour, wear: 0.5 },
    ...(width > 4 && { cheeks: { width: 0.3, rise: 0.08, colour: 0xb4aea3 } }),
    ...WALK_STEPS[promenade],
    ...(cheeks && { cheeks }),
    rail,
  });
  if (!count || line.length > 2 || lengthOf(line.map(([x, , z]) => [x, z])) > LONG)
    return flightsAlong(line, { riser: RISER, landing: width + 2 * look.cheeks.width, junctions, ...look });
  const [[x0, y0, z0], [x1, y1, z1]] = line;
  return [{ from: [x0, z0], to: [x1, z1], y0, y1, steps: Math.max(1, Math.round(Math.abs(y1 - y0) / RISER)), ...look }];
}
