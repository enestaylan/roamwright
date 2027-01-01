/**
 * The quarter north of EE where the staff live, and the ground round its houses: the path to every door, the low walls with their iron fences along the pavements, a playground, bins,
 * and what grows in the gardens. Outlines and roads are the map's; fences, playground and gardens are set after what one sees from the road, not measured.
 * @module
 */
import { floorOnSlope } from 'roamwright/geometry/premises/house-body.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { guardFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { doorInWall } from 'roamwright/motion/towns/place-spots.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import market from './buildings/meteksan.js';
import { HOUSES } from './data/houses.js';
import { ROUND_ROADS } from './outskirts.js';
import { PARKING } from './data/map.js';
import { LONG_BLOCK } from './data/long-block.js';
import { STAFF_ROWS } from './data/staff-houses.js';
import { isOfStaff, NORTHERN_WALKS } from './road-looks.js';
import { bareLand } from './levels.js';
import { LAND_AT } from './lojmans/blocks.js';

const CREAMS = [0xe6dfcd, 0xe2dac6, 0xe9e3d4, 0xddd4be],
  TILES = { kind: 'pitched', slope: 0.44, eave: 0.95, surface: 'pantiles', colour: 0xb08468, wear: 0.5, parts: 'wings', chimneys: 2 };

const { y: BLOCK_FLOOR } = LONG_BLOCK,
  STOREY = 3, // metres
  STEP = 0.17, // of the sill before a door
  BY_DOOR = 2.6; // to either side of a door's middle the ground is level

// A house has its ground floor by its door, and under it the storeys the slope leaves open.
function standOf({ line, door, floor }) {
  const y = floor ?? bareLand(...readMapLine(door)[0]) + STEP,
    low = Math.min(...readMapLine(line).map(([x, z]) => bareLand(x, z)));
  return { y, cellars: Math.max(0, Math.floor((y - low - 0.4) / STOREY)) };
}

/** Every one of them as a row of `HOUSES`, with its `door`, `x,z`. */
export const STAFF_HOUSES = STAFF_ROWS.map(({ storeys, floor, ...row }, i) => ({
  ...{ ...row, ...standOf({ ...row, floor }) },
  storeys: Array.from({ length: storeys + standOf({ ...row, floor }).cellars }, () => STOREY),
  colour: row.colour ?? CREAMS[i % CREAMS.length],
  look: 'staff',
  roof: TILES,
}));

/** The doors of their stairs, each in its wall as `doorInWall` tells it, with two flats to a storey behind it. */
export const STAIR_DOORS = STAFF_HOUSES.map(({ line, door, y, storeys, cellars }) => ({
  ...doorInWall(readMapLine(line), readMapLine(door)[0]),
  ...{ y, flats: (storeys.length - cellars) * 2 },
}));

// The land before the northern doors of the long house was dug down to its car park.
const FORECOURT = readMapLine('29.5,-648.9 97.5,-648.9 97.5,-652.4 80.6,-652.4 79.8,-666.9 41,-664.2 41,-652.4 29.5,-652.4');

const QUARTER = [22, -662, 262, -352], // x and z it lies between
  corner = HOUSES.filter(({ isInCorner }) => isInCorner), // the houses by the market
  WAYS = STAFF_ROWS.map(({ path }) => readMapLine(path)),
  PAVED = { surface: 'flags', colour: 0x9d978c, seed: 2, wear: 0.6, group: 'paving', edge: { width: 0.1, colour: 0x8d8981 } };

// along the pavements before the gardens
const FENCES = [
    '109.5,-484.5 120.2,-465.7 126,-456.9 136,-444.6 139.8,-441.7',
    '200.6,-459.6 195.2,-447.4 184.1,-422.4',
    '118,-557.2 92.9,-520.8 97.5,-508.5 105,-495.8',
    '142,-559.8 198.3,-559.3',
    '209.6,-560.5 211.3,-555.3 212.3,-550.2 212.5,-542.4 210.5,-534.7 206.6,-525 202.5,-517 201.8,-512', // before 45. and 46. Lojman (lojmans/58, 63)
    '115,-613 114.6,-584',
    '92.2,-411 92.6,-390',
  ],
  FENCE = { high: 1.15, post: 2.2, bar: 0.12, colour: 0x2a2320, wall: { high: 0.4, thick: 0.24, stuff: ['concrete', 0xb3aea2, 0.6] } },
  // at the east end of the long house, over the way down to its lowest windows (lojmans/48, 50)
  BLOCK_RAIL = { high: 1, post: 1.9, bar: 0.13, colour: 0x5c6165, wall: null },
  // and over the sunk strip along the younger one (lojmans/07)
  BLOCK_RAILS = ['97.3,-651.4 97.4,-638.6', '155.9,-577.6 155.9,-573.6 171.9,-573.6'].map(readMapLine),
  GAP = 1.1, // metres left open to each side of a path
  PLAY = [109, -533],
  // `kind x,z turn`, a list to each kind: `turn` in eighths of a circle
  YARD = {
    swings: '112.5,-535.5,1',
    slide: '105,-531,6',
    seesaw: '108.8,-532,3',
    rider: '108.4,-528.4,2 107.4,-535,5',
    sandpit: '112.8,-529.6,0 147.6,-451,0',
    carpetBeam: '152.6,-457.2,0 134.6,-500,2 190,-527,0 160.8,-484.6,1',
    // behind the kerb of the road or the car park they serve, on their slabs (lojmans/34)
    container: '156.9,-437.3,7 158.1,-438.5,7 119,-497.8,0 209.4,-465.2,2 206.4,-503.2,2 165.2,-568.4,0 99.4,-556.8,2',
    bicycles: '126.8,-463,2 186.4,-497,0 165,-555.2,0',
    postBin: '123.4,-459.8,0 196.3,-447.6,0 102.4,-500.4,0 182.4,-410.6,0 163.6,-428.4,0',
    bench: '110.4,-525,4 115.6,-532,2 158,-488.6,0 115.5,-424.4,1',
  },
  MORE = { swings: [{ seats: 3 }] },
  EACH = { container: { colour: 0x5a93dc, wear: 0.2, isPainted: true, slab: true } };

// The committee house faces across the parking aisle. Its three stone steps run up to the glazed door.
const committee = corner.find(({ name }) => name === 'UNICEF'),
  [threshold] = readMapLine(committee.door);
/** The flight on the car park side, in campus metres. */
export const HOUSE_STEPS = guardFlight({
  from: [120.23, -429.91],
  to: threshold,
  steps: 3,
  width: 4.55,
  y0: -26.14,
  y1: committee.y,
  landings: [{ after: 3, long: 1.01 }],
  cheeks: { width: 0.11, rise: 0.04 },
  rail: { high: 0.9, every: 1.1, colour: 0x686762 },
  surface: 'granite',
  colour: 0xe3e1d5,
  wear: 0.42,
});
const FASCIA = [
  { off: -1.44, wide: 1.4, lines: ['Milli Komite', 'Evi'] },
  { off: -0.08, wide: 1.32, lines: ['unicef'], colour: 0xa4d9ff, ink: 0xf6fafc, size: 0.276 },
  { off: 1.36, wide: 1.56, lines: ['National Committees', 'House'] },
];

// The names on boards by the gates.
const BOARDS = [
  { at: '100.6,-398', to: [88, -398], lines: ['ÖĞRENCİ DEKANLIĞI', 'U BİNASI'], colour: 0xe9e6da, ink: 0x2b3f63, wide: 2.6, size: 0.17 },
  { at: '124.6,-461.8', to: [118, -457], lines: ['1 LOJMAN'], colour: 0x3c4a42, ink: 0xf2efe4, wide: 1.35, size: 0.17 },
  { at: '197.4,-450.4', to: [204, -447], lines: ['2 LOJMAN'], colour: 0x3c4a42, ink: 0xf2efe4, wide: 1.35, size: 0.17 },
  { at: '191.2,-495.8', to: [197, -495], lines: ['3 LOJMAN', '4 LOJMAN'], colour: 0x3c4a42, ink: 0xf2efe4, wide: 1.35, size: 0.17 },
  { at: '125.2,-497.6', to: [125, -489], lines: ['5 LOJMAN'], colour: 0x3c4a42, ink: 0xf2efe4, wide: 1.35, size: 0.17 },
];

// Humps in the road, `x,z` on it and a point further along.
const HUMPS = ['204.7,-375.5 205.3,-370', '87,-404 87.7,-393.4'];

// The point of a piece of a line next to another, and how far off it is, metres.
const nearestOn = ([ax, az], [bx, bz], x, z) => {
    const [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      at = [ax + dx * share, az + dz * share];
    return { at, off: Math.hypot(x - at[0], z - at[1]) };
  },
  awayFrom = (line, x, z) => Math.min(...line.slice(1).map((to, i) => nearestOn(line[i], to, x, z).off)),
  isInQuarter = (x, z) => x > QUARTER[0] && z > QUARTER[1] && x < QUARTER[2] && z < QUARTER[3];

// Only the local drives have grey blocks across the full width. The through roads follow their own kerbs.
const BESIDE = 1.6, // metres
  // the walks before the houses of stone are of asphalt (lojmans/56, 58, 63)
  isTarred = ({ line }) => ['161,-565', '208,-545'].some(at => lineDistance(line, ...readMapLine(at)[0]) < 2),
  streets = ROUND_ROADS.filter(({ line }) => line.some(at => isInQuarter(...at))),
  PAVEMENTS = streets
    .filter(({ isLane, line }) => !isLane && !line.every(isOfStaff)) // the lanes among the houses in the north have their own kind
    .map(road => ({ line: road.line, width: road.width + BESIDE * 2, parts: NORTHERN_WALKS.get(road), isTarred: isTarred(road) }));

/** @param {{ line: number[][], isLane?: boolean }} road Its line `[x, y, z]` a point. @returns {number} How much broader than itself the land is level across it, metres: for its pavements, where it has them. */
export const besideRoad = ({ line, isLane }) => (!isLane && line.some(([x, , z]) => isInQuarter(x, z)) ? BESIDE * 2 + 0.8 : 1);

// the sand the children play on
const SAND = roundOutline(...PLAY, 1).map(([x, z]) => [
  PLAY[0] + (x - PLAY[0]) * (8 + Math.sin(x * 3)),
  PLAY[1] + (z - PLAY[1]) * (7 + Math.cos(z * 2)),
]);

// behind the bays along the second street, from the bus shelter on (lojmans/15, 16)
const BLOCK_WALK = readMapLine('26.4,-653.3 29.6,-647.2 9.9,-619.2 7.6,-616.6');

/** @returns {object[]} The paths to the doors, the pavements, the ground of the playground and the slabs under what stands there, as areas of `layGround`. */
export const staffAreas = () => [
  ...PAVEMENTS.filter(road => !road.parts).map(({ line, width, isTarred: tarred }) => ({
    ...{ ...PAVED, seed: 3, follows: true, colour: 0x96938c, edge: null },
    ...{ line, width, surface: tarred ? 'asphalt' : 'setts' },
  })),
  // The setts turn in between the pines beyond the last fence post (north/80).
  {
    ...PAVED,
    surface: 'setts',
    colour: 0xa09c93,
    line: readMapLine('145,-434 147.2,-439 145.5,-445 144.6,-450 143,-454 129,-454 126,-457'),
    width: 2.15,
  },
  ...WAYS.map(line => ({ ...PAVED, line, width: 1.5 })),
  { ...PAVED, surface: 'concrete', colour: 0xbdb7aa, line: BLOCK_WALK, width: 1.7 },
  // before the western door of the younger long house: small grey slabs in a pale edge, the broad way in and a place beside a bed (lojmans/07)
  ...['151.7,-578.4 155.4,-578.4 155.4,-568.2 151.7,-568.2', '138.2,-576.6 144.4,-576.6 144.4,-568.2 138.2,-568.2'].map(line => ({
    ...{ ...PAVED, colour: 0xa8a49b, seed: 30, wear: 0.35 },
    ...{ points: readMapLine(line), edge: { width: 0.16, surface: 'granite', colour: 0xc9c4b8 } },
  })),
  { ...PAVED, colour: 0xd1d0c4, line: [HOUSE_STEPS.to, [119.14, -431.15]], width: 6.2 },
  {
    points: SAND,
    ...{ surface: 'unpaved', colour: 0xb9a37c, wear: 0.6 },
    edge: { width: 0.14, surface: 'granite', colour: 0x9a958c },
  },
];

const FARTHEST = 6; // metres
// How far from a place towards `[ux, uz]` the edge of a road or a car park lies, metres, no more than that.
const LOTS = PARKING.map(readMapLine).filter(points => points.some(point => isInQuarter(...point)));
function roomToKerb([x, z], [ux, uz]) {
  // of all roads only the few pieces that one can reach at all
  const pieces = ROUND_ROADS.flatMap(({ line, width }) =>
      line.slice(1).flatMap((to, i) => {
        const from = line[i],
          reach = FARTHEST + width / 2,
          isBy = (axis, at) => Math.min(from[axis], to[axis]) < at + reach && Math.max(from[axis], to[axis]) > at - reach;
        return isBy(0, x) && isBy(1, z) ? [{ from, to, half: width / 2 }] : [];
      }),
    ),
    isDriven = (px, pz) =>
      LOTS.some(points => insidePolygon(points, px, pz)) || pieces.some(({ from, to, half }) => nearestOn(from, to, px, pz).off < half);
  let far = 0;
  while (far < FARTHEST && !isDriven(x + ux * far, z + uz * far)) far += 0.2;
  return far;
}

// The dean's building stands on the same hillside as the staff houses.
const dean = corner.find(({ letter }) => letter === 'U');

/** @returns {object[]} The land as it was made for the houses: the slope dug away above each, and level before its door; as `grades` of `createLaidLand`. */
export const staffGrades = () => [
  { points: readMapLine('125,-434.5 113.1,-424 115.6,-421.1 127.5,-431.6'), y: HOUSE_STEPS.y0, blend: 3, firm: true },
  { points: SAND, y: bareLand(...PLAY) - 0.7, blend: 3.5 },
  ...[...STAFF_HOUSES, dean].map(({ line, y, letter, block }, i) => {
    // The glazing of U runs down to the floor, lower than the sills of the flats.
    const points = readMapLine(line),
      limit = letter === 'U' ? (y ?? floorOnSlope(points, bareLand)) - STEP : y + 0.4,
      door = STAIR_DOORS[i],
      dugTo = (x, z) => {
        // the wall's own strip does not climb over the step of its door, nor fall away from it
        if (door && Math.hypot(x - door.x, z - door.z) < BY_DOOR) return door.y - STEP;
        const land = bareLand(x, z);
        if (block) return LAND_AT[block](x, z);
        return Math.max(Math.min(land, limit), land - STOREY);
      },
      walls = [...points, points[0]].flatMap(([bx, bz], corner, all) => {
        if (!corner) return [[bx, dugTo(bx, bz), bz]];
        const [ax, az] = all[corner - 1],
          count = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.2);
        return Array.from({ length: count }, (_, k) => {
          const share = (k + 1) / count,
            [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
          return [x, dugTo(x, z), z];
        });
      });
    // The flats have narrow planted strips between their walls and the drive. Only U needs a broad cut under its glazing.
    const verge = letter === 'U' ? { width: 3.4 } : { width: 1.5, flat: 0.6 };
    return { line: walls, ...verge, blend: 4, bank: 1.6, first: true };
  }),
  ...STAFF_HOUSES.map(({ y }, i) => {
    const [[ax, az], [bx, bz]] = WAYS[i],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long],
      at = (out, side) => [ax + ux * out - uz * side, az + uz * out + ux * side];
    // It ends one square of the ground before a kerb, whose foot would stand over what falls away beneath it.
    const out = Math.max(1.4, Math.min(2.4, ...[-1.4, 0, 1.4].map(side => roomToKerb(at(0, side), [ux, uz]) - 2.2)));
    return { points: [at(-0.4, -1.4), at(out, -1.4), at(out, 1.4), at(-0.4, 1.4)], y: y - STEP + 0.05, blend: 3.5, firm: true };
  }),
  { points: FORECOURT, y: BLOCK_FLOOR - STEP, blend: 5 },
];

// where along a fence paths go through it
function gapsOf(line) {
  const gaps = [];
  let from = 0;
  line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = line[i],
      long = Math.hypot(bx - ax, bz - az);
    for (const way of WAYS)
      way.slice(1).forEach(([qx, qz], k) => {
        const [px, pz] = way[k],
          turn = (bx - ax) * (qz - pz) - (bz - az) * (qx - px);
        if (Math.abs(turn) < 1e-6) return;
        const s = ((px - ax) * (qz - pz) - (pz - az) * (qx - px)) / turn,
          t = ((px - ax) * (bz - az) - (pz - az) * (bx - ax)) / turn;
        if (s >= 0 && s <= 1 && t >= 0 && t <= 1) gaps.push([from + s * long - GAP, from + s * long + GAP]);
      });
    from += long;
  });
  return gaps.sort((a, b) => a[0] - b[0]);
}

// half as wide, half as deep and as high as what one cannot walk through, metres
const BARS = { swings: [1.9, 0.5, 2.2], slide: [1.7, 0.35, 1.4], seesaw: [1.6, 0.2, 0.8], sandpit: [1.6, 1.6, 0.25], container: [0.9, 0.6, 1.3], bicycles: [1.1, 0.8, 1], postBin: [0.2, 0.2, 1], bench: [0.9, 0.3, 0.8], carpetBeam: [1, 0.08, 1.6], nameBoard: [0.9, 0.1, 2] }; // prettier-ignore

// The places along a line, one in so many metres.
const stopsEvery = (line, apart) =>
  line.slice(1).flatMap(([bx, bz], i) => {
    const [ax, az] = line[i],
      many = Math.ceil(Math.hypot(bx - ax, bz - az) / apart);
    return Array.from({ length: many + 1 }, (_, n) => ({ x: ax + ((bx - ax) * n) / many, z: az + ((bz - az) * n) / many }));
  });

// `x,z,turn` each, turned by eighths of a circle.
const placesOf = list => list.split(' ').map(place => place.split(',').map(Number));

const AROUND = { container: 3.4, sandpit: 3 }; // metres of room round some of them
/** Where all that stands, `{ x, z, r }` each, its fences by a point in every two metres: nothing else is set there, and no trunk stands within `r` metres. */
export const yardPlaces = [
  ...Object.entries(YARD).flatMap(([kind, list]) => placesOf(list).map(([x, z]) => ({ x, z, r: AROUND[kind] ?? 1.8 }))),
  ...FENCES.flatMap(row => stopsEvery(readMapLine(row), 2)).map(({ x, z }) => ({ x, z, r: 1 })),
];

/**
 * Builds what stands in the gardens and yards.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces @param {(x: number, z: number) => number} groundAt
 * @returns {{ solids: object[] }} As `addHouses` takes them.
 */
export function buildYards(faces, groundAt) {
  const solids = FENCES.flatMap(row => {
    const line = readMapLine(row);
    return buildIronFence(faces, { ...FENCE, line, open: gapsOf(line), heightAt: groundAt }).solids;
  });
  for (const line of BLOCK_RAILS) solids.push(...buildIronFence(faces, { ...BLOCK_RAIL, line, heightAt: groundAt }).solids);
  let count = 0;
  const set = (kind, x, z, angle, more) => {
    const [ax, az] = [Math.cos(angle), Math.sin(angle)],
      { y } = standFitting(faces, { ...more, kind, x, z, ax, az, pick: (++count * 0.618) % 1 }, { heightAt: groundAt });
    if (!BARS[kind]) return;
    const [wide, deep, high] = BARS[kind],
      points = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + ax * wide * u - az * deep * v, z + az * wide * u + ax * deep * v]); // prettier-ignore
    solids.push({ points, y0: y - 1, y1: y + high });
  };
  for (const [kind, list] of Object.entries(YARD))
    placesOf(list).forEach(([x, z, turn], i) => set(kind, x, z, (turn * Math.PI) / 4, { ...EACH[kind], ...MORE[kind]?.[i] }));
  for (const { at, to, ...board } of BOARDS) {
    const [[x, z]] = readMapLine(at);
    set('nameBoard', x, z, Math.atan2(-(to[0] - x), to[1] - z), board);
  }
  const { x, z, yaw } = doorInWall(readMapLine(committee.line), threshold),
    ax = Math.cos(yaw),
    az = -Math.sin(yaw);
  for (const { off, ...board } of FASCIA)
    buildFitting(faces, {
      kind: 'nameBoard',
      x: x + ax * off,
      y: committee.y + 2.55,
      z: z + az * off,
      ax,
      az,
      pick: 0.4,
      depth: 0.82,
      colour: 0xf2faff,
      size: 0.138,
      ...board,
    });
  for (const hump of HUMPS) {
    const [[x, z], [toX, toZ]] = readMapLine(hump),
      angle = Math.atan2(-(toX - x), toZ - z),
      [nx, nz] = [-Math.sin(angle), Math.cos(angle)];
    set('speedHump', x, z, angle, { wide: 5.7, slope: (groundAt(x + nx, z + nz) - groundAt(x - nx, z - nz)) / 2 });
  }
  for (const { x, y, z, yaw, flats } of STAIR_DOORS) {
    const [ax, az] = [Math.cos(yaw), -Math.sin(yaw)],
      lowest = Math.min(...[-1.2, 0, 1.2].flatMap(u => [0, 0.5, 1.05].map(out => groundAt(x + ax * u - az * out, z + az * u + ax * out))));
    buildFitting(faces, { kind: 'stairDoor', flats, x, y, z, ax, az, down: Math.max(0.4, y - lowest + 0.1), pick: (++count * 0.618) % 1 });
  }
  return { solids };
}

// ── What grows there ──
const walls = [...STAFF_ROWS, ...corner].map(({ line }) => readMapLine(line)),
  ALL = [...walls, readMapLine(HOUSES.find(({ file }) => file === 'meteksan').line)],
  offWalls = (points, x, z) => {
    if (insidePolygon(points, x, z)) return -1;
    let near = Infinity;
    points.forEach(([bx, bz], i) => {
      const [ax, az] = points.at(i - 1),
        [dx, dz] = [bx - ax, bz - az],
        share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      near = Math.min(near, Math.hypot(x - ax - dx * share, z - az - dz * share));
    });
    return near;
  },
  fromHouse = (x, z) => Math.min(...ALL.map(points => (Math.hypot(points[0][0] - x, points[0][1] - z) > 60 ? 60 : offWalls(points, x, z)))), // prettier-ignore
  isOnWay = (x, z, spare) => WAYS.some(line => awayFrom(line, x, z) < spare);

/** @param {(x: number, z: number) => number} groundAt The land, metres. @param {(x: number, z: number) => boolean} isOpen Whether something may grow there. @returns {{ names: string[], rows: Float32Array }[]} Shrubs along the walls and the fences, as `standRows` of `createPlantBeds` takes them. */
export function gardenShrubs(groundAt, isOpen) {
  const random = mulberry32(1307),
    low = [],
    blossoms = [],
    greens = [[0.075, 0.12, 0.04], [0.1, 0.14, 0.05], [0.06, 0.1, 0.06], [0.12, 0.13, 0.05]], // prettier-ignore
    pinks = [[0.55, 0.06, 0.08], [0.6, 0.25, 0.3], [0.7, 0.62, 0.5]], // prettier-ignore
    of = list => list[Math.floor(random() * list.length)];
  const inYard = (x, z) => yardPlaces.some(thing => thing.r > 1 && Math.hypot(thing.x - x, thing.z - z) < 1.6);
  const along = (line, off, every, share, put) => {
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i],
        long = Math.hypot(bx - ax, bz - az);
      for (let u = every * random(); u < long; u += every * (0.7 + 0.6 * random())) {
        const out = off + (random() - 0.5) * 0.35,
          [x, z] = [ax + ((bx - ax) * u - (bz - az) * out) / long, az + ((bz - az) * u + (bx - ax) * out) / long];
        if (random() < share && isOpen(x, z) && !isOnWay(x, z, 1.5) && fromHouse(x, z) > 0.55 && !inYard(x, z)) put(x, groundAt(x, z), z);
      }
    });
  };
  const bush = (x, y, z) => low.push(x, y, z, 0.55 + 0.65 * random(), random() * 6.28, ...of(greens)),
    rose = (x, y, z) => blossoms.push(x, y, z, 0.6 + 0.4 * random(), random() * 6.28, ...of(pinks)),
    any = (x, y, z) => (random() < 0.2 ? rose : bush)(x, y, z);
  for (const points of walls) for (const side of [-1, 1]) along([...points, points[0]], side * 1.05, 1.5, 0.42, any);
  for (const row of FENCES) {
    along(readMapLine(row), 0.75, 0.95, 0.85, bush);
    along(readMapLine(row), 1.7, 2.1, 0.5, any);
  }
  // Low planting at the feet of the two evergreens, clear of the stone walk.
  for (const [x, z] of readMapLine('122.55,-433.12 123.38,-433.8 124.15,-434.12 116.72,-427.86 116.15,-427.31 115.36,-426.83'))
    if (isOpen(x, z)) bush(x, groundAt(x, z), z);
  return [
    { names: ['bush', 'bush', 'bush'], rows: Float32Array.from(low) },
    { names: ['blossom', 'blossom'], rows: Float32Array.from(blossoms) },
  ];
}

// ── Who goes about there ──
// Offset from the centre of a road, positive to its right.
const pavementOf = (line, off) =>
  line.map(([x, z], i) => {
    const [[ax, az], [bx, bz]] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
      long = Math.hypot(bx - ax, bz - az) || 1;
    return [x - ((bz - az) / long) * off, z + ((bx - ax) / long) * off];
  });

// From each door of the market, by where it is along its front, over its pavement to the road's.
const MARKET_DOORS = [
  { along: -0.9, busy: 7 },
  { along: 7, busy: 7 },
  { along: 21.6, busy: 4 },
].map(({ along, busy }) => {
  const [cos, sin] = [Math.cos(market.turn), Math.sin(market.turn)],
    put = x => [market.at[0] + x * cos + along * sin, market.at[1] - x * sin + along * cos];
  return { busy, yaw: Math.atan2(cos, -sin), line: [put(0.9), put(7)] };
});
// Follow the paved side only. The small lanes are shared with cars.
const ALONG = [
    ...PAVEMENTS.flatMap(road => {
      if (!road.parts) return [-1, 1].map(side => ({ width: BESIDE, line: pavementOf(road.line, (side * (road.width - BESIDE)) / 2) }));
      return road.parts.flatMap(({ line, width, sides }) =>
        [-1, 1].flatMap(side => {
          const walk = sides[side > 0 ? 'right' : 'left'].walk;
          return walk ? [{ width: walk.width, line: pavementOf(line, (side * (width + walk.width)) / 2) }] : [];
        }),
      );
    }),
    ...streets.filter(({ isLane }) => isLane).map(({ line }) => ({ width: 3, line })),
  ],
  // a path to a door, on to where people walk next to its end
  joined = way => {
    const near = ALONG.flatMap(({ line }) => line.slice(1).map((to, i) => nearestOn(line[i], to, ...way.at(-1)))).sort(
      (one, other) => one.off - other.off,
    )[0];
    return near.off < 0.1 || near.off > 16 ? way : [...way, near.at];
  };
/** The pavements and paths of the quarter as ways for `createPlacePeople`. */
export const staffWays = [
  ...ALONG,
  ...WAYS.map(line => ({ line: joined(line), width: 1.5 })),
  { line: joined(BLOCK_WALK), width: 1.7 },
  ...MARKET_DOORS.map(({ line }) => ({ line, width: 2 })),
];
/** Its street lamps, `[x, z, ax, az]` with the way of the road there: one in every so many metres, at the back of the left pavement. */
export const STAFF_LAMPS = PAVEMENTS.flatMap(road => {
  const line = pavementOf(road.line, 0.25 - road.width / 2),
    lamps = [];
  let left = 9;
  line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = line[i],
      long = Math.hypot(bx - ax, bz - az);
    for (; left < long; left += 27)
      lamps.push([ax + ((bx - ax) * left) / long, az + ((bz - az) * left) / long, (bx - ax) / long, (bz - az) / long]);
    left -= long;
  });
  return lamps.filter(
    ([x, z]) =>
      isInQuarter(x, z) &&
      !isOnWay(x, z, 1.2) &&
      fromHouse(x, z) > 1 &&
      !PAVEMENTS.some(({ line: other, width: wide }) => awayFrom(other, x, z) < wide / 2 - BESIDE),
  );
});
/** Its doors for the same, where each path meets its house, and those of the market. */
export const staffDoors = [
  ...WAYS.map(([[x, z], [outX, outZ]]) => ({ x: (x + outX) / 2, z: (z + outZ) / 2, busy: 1 })),
  ...MARKET_DOORS.map(({ line: [[x, z]], busy, yaw }) => ({
    x,
    z,
    yaw,
    busy,
    hours: [
      [8, 0],
      [9, 1],
      [21, 0.8],
      [22, 0],
    ],
  })),
];
/** The benches of the yards, as `BENCHES` of `things.js` are told: `looks`, the way whoever sits there faces. */
export const yardBenches = placesOf(YARD.bench).map(([x, z, turn]) => ({ x, z, looks: (-turn * Math.PI) / 4 }));
/** Where children play and their elders stand by, `x,z` each. */
export const yardStays = {
  rings: '200.4,-381.2 200.2,-374.6 202.4,-364.3 104.4,-533.6 112.4,-528 156.6,-486.6 131.6,-478.4 187.6,-469.4 176.4,-413.6',
  play: '110.6,-534 106.8,-532.6 109.6,-528.6',
};
