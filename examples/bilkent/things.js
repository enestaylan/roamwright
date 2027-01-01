/**
 * What stands and lies in the square and along the walks: benches and bins, lamps, planters with their flagpoles, notices, leaves and stains.
 * @module
 */
import { OPEN_SKY } from 'roamwright/geometry/builder/city-surface.js';
import { ironCover, slotDrain } from 'roamwright/geometry/ground/drains.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { offBrink } from 'roamwright/geometry/ground/off-brink.js';
import { arcLine } from 'roamwright/geometry/towns/screen-walls.js';
import { boomSolids } from 'roamwright/geometry/towns/parking-boom.js';
import { buildBankFacing } from 'roamwright/geometry/towns/bank-facing.js';
import { buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { layStone } from 'roamwright/geometry/towns/rock-outcrop.js';
import { buildRoofs, carportRoof, hallOnOutline } from 'roamwright/geometry/towns/roof-plans.js';
import { buildStorageTanks } from 'roamwright/geometry/towns/storage-tanks.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { sunFields } from 'roamwright/geometry/towns/sun-fields.js';
import { guardRail } from 'roamwright/geometry/towns/guard-rail.js';
import { groundBearing, standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { COURT_PANELS, SUN_ROOFS, TANKS, WHITE_HALLS } from './data/since-the-map.js';
import { BRINK_RAIL, GUARD_RAIL } from './data/dry-ground.js';
import { COURT_BORDERS, COURT_FLOWERS } from './data/sports-garden.js';
import { WALK_POSTS, WALK_COVER, WALK_DRAINS, WALK_FOOT } from './data/promenade.js';
import { LOW_WALLS, POINTS, WATERS } from './data/map.js';
import { flowersHere } from './dorms/planting.js';
import { BENCHES_HERE, ROUNDED_HERE, buildDormThings } from './dorms/things.js';
import { GREEN_ROUNDED, buildGreenThings } from './green/things.js';
import { BOWL_FLOWERS, DRUM, RED_LEAVES } from './data/planting.js';
import { LEVELS } from './levels.js';
import { libraryBenches } from './library.js';
import { BOOMS } from './data/parking-barriers.js';
import { STAIR_DOORS } from './staff-quarter.js';
import { BOWL, BOWL_WALL, COURT_WALL, PANELS, STATUE } from './square.js';
import { tendLibraryBed } from './center/library-bed.js';
import { centerGrounds } from './center/grounds.js';
import { bankFacing, lamps as wayLamps, parapets } from './mosque/way.js';
import { avenueLamps, gateWarning, junctionPosts } from './center/roadside.js';
import { buildSideDrives } from './around/side-drives.js';
import { buildGates } from './gates.js';
import { buildStops } from './stops.js';
import { BIN_SCALE } from './bins.js';
import { FORECOURT_RACK } from './ee-forecourt.js';
import { ISLAND_STONES } from './data/ee-forecourt.js';
import { buildWayRails } from './way-rails.js';
import { sunRoofed } from './bodies.js';

const TRAVERTINE = 0xcdbfa4,
  CAST = 0x3d4143, // black iron as it looks by day
  level = name => LEVELS.find(each => each.name === name);

// one at either side of the statue, where the rim of its lawn meets the pool's: so they stand on the photographs of 2014 and of 2018
const BOWLS = '-34.3,27.7 -26.3,28.1';
/** The same two as places in the world, metres, the light at the height of their dish. */
export const BOWL_LIGHTS = readMapLine(BOWLS).map(([x, z]) => ({ x, y: 3.9, z }));
const BURNERS = '-31.7,26.9 -28.9,26.9 -31.7,29.6 -28.9,29.6';
/** What the four floodlights at the statue's foot throw on it by night. */
export const FLOODS = readMapLine(BURNERS).map(([x, z]) => ({
  at: [x, STATUE.y + 0.15, z],
  to: [STATUE.x, STATUE.y + 3.1, STATUE.z],
  colour: 0xffdcae,
  strength: z < STATUE.z ? 5 : 2.6,
  spread: 0.75,
  reach: 5,
}));

/** The light the statue has of the two bowls before it, which fills what the burners at its foot leave dark. */
export const FILLING = readMapLine(BOWLS).map(([x, z]) => ({
  at: [x, STATUE.y + 3.8, z],
  to: [STATUE.x, STATUE.y + 3, STATUE.z],
  colour: 0xffe2bd,
  strength: 1.6,
  spread: 0.9,
  reach: 9,
}));

/** Everything that stands there, by its kind among the engine's street fittings: rows of `x,z`, what they look at (`to`; the pool where it is `pool`), and their own words. */
const STANDING = [
 ...centerGrounds.fittings,
  { kind: 'globe', colour: CAST, at: '-45.2,27 -37.6,27.3 -23,28.2 -14.3,28.5 -46.3,37 -46.8,46 -13.9,37 -14.2,46 -35.6,57.6 -26,57.6 -50,63.6 -14,64.8 -37.8,70 -26.6,70 -38,92 -27.4,92 -47,88 -29,121 -45,118 -54,124 -27,139 -57,136 -42,152 -20,112' },
  // Clusters over the barberry between FB and FC (south-middle/56).
  { kind: 'globe', globes: 4, colour: CAST, up: 3.45, round: 0.19, at: '56.2,341 71.4,341' },
  // the promenade's and the approaches'
  { kind: 'globe', globes: 2, colour: CAST, up: 3.7, at: `${WALK_POSTS} -5.2,-34 -5.4,-52 7,-34 8,-52 -8.2,172 -8.6,196 -9.6,222 -10.8,246 -26,286 -16.6,286 -27.4,312 -18.6,312 -45,428` },
  // on the edge of the big field, along the walk before 76. Yurt (dorms/44)
  { kind: 'globe', globes: 2, colour: CAST, up: 3.3, round: 0.17, at: '-110.9,471.2 -86.6,465.2' },
  // posts with one long bent arm in the banks of juniper by the terrace (south-middle/24, 25)
  { kind: 'roadLamp', up: 5.8, arm: 1.5, colour: CAST, headColour: CAST, way: [1, 0], at: '-20,-6' },
  { kind: 'roadLamp', up: 5.8, arm: 1.5, colour: CAST, headColour: CAST, way: [-1, 0], at: '-15.5,4.5' },
  { kind: 'bowl', up: 3.9, round: 0.3, deep: 0.4, flutes: 12, colour: CAST, at: BOWLS },
  { kind: 'floodlight', to: [STATUE.x, STATUE.z], at: BURNERS },
  // by the bridge of EE, across the road from it, and before the porch of EB
  { kind: 'globe', colour: CAST, at: '121,-339.4 121,-322.6 107.4,-316 104.6,-326 36.6,-293.4 29.4,-281.6' },
  { kind: 'planter', poles: 2, balls: 3, colour: TRAVERTINE, solid: [1.7, 0.8, 1.1], at: '-45.3,53.6 -16.6,53.4' },
  { kind: 'postBin', scale: BIN_SCALE, to: 'pool', at: '-48.2,31.4 -41.2,43.6 -21,43.4 -48.6,45.4 -35.2,73.8 -29.8,88 -13.2,194.6 -36.2,2.6' },
  { kind: 'noticeBoard', to: [-40, 22], papers: 18, at: '-51.2,19.4' },
  { kind: 'noticeBoard', to: [-20, 70], papers: 13, wide: 1.2, at: '-13.6,62.6' },
  { kind: 'pillar', posters: 16, at: '-12.2,17.6', solid: [0.6, 0.6, 3] },
  { kind: 'bicycles', parked: 0.55, colour: 0x2f5f46, at: '-12.6,22.6 -51.4,38.6 119,-309.2 121.6,-309.2' },
  { kind: 'bollard', at: '-46,12.6 -43,12.5 -18,12.2 -15,12.2' },
  { kind: 'hydrant', at: '-52.6,49.4' },
  { kind: 'cabinet', to: [-30, 30], at: '-8.8,47.6' },
  // Beside the uphill bus shelter, facing the two lanes below the Engineering crossing.
  { kind: 'crossingSign', at: '2.4,-230.8', to: [-6,-224], wide: 0.66, foot: 1.74, plate: 0x253fff, solid: [0.05,0.05,2.4] },
]; // prettier-ignore

/** Single maples round the pool, `x,z`, whose leaves are dark red; flowers stand at their feet. */
export const COPPERS = '-40.6,51 -37,43.8 -24.4,43.6 -20.6,50.8';
const REDS = [0x5a1f1c, 0x7a2f24, 0x8c4a2a, 0x4a1a1c, 0x9a6a34],
  BROWNS = [0x8a6a34, 0xa8863c, 0x6e5230, 0x7c7a3a];

const EARTH = { surface: 'soil', colour: 0x4a3b2c, wear: 0.5 },
  COPING = 0.22, // metres, the stone round the earth of the bowl's wall
  ringAt = (r, [from, to]) => arcLine([BOWL.x, BOWL.z], r, from * Math.PI, to * Math.PI, 0.6),
  bedOf = (ends, inset = 0, { inner, deep } = BOWL_WALL) => [
    ...ringAt(inner + inset, ends),
    ...ringAt(inner + deep - inset, ends).reverse(),
  ],
  COURT_BED = { inner: COURT_WALL.inner, deep: COURT_WALL.bed.deep },
  RAISED_BEDS = [
    ...BOWL_WALL.ends.map(ends => ({ points: bedOf(ends), top: BOWL.rows * BOWL.high + BOWL_WALL.high })),
    { points: bedOf(COURT_WALL.bed.ends, 0, COURT_BED), top: COURT_WALL.high, colour: 0xc4b79c }, // of the screen's own stone
  ],
  // a wall of travertine to sit on, its coping a little over it
  COURT_SEAT = {
    ...{ line: ringAt(COURT_WALL.inner + COURT_WALL.seat.thick / 2, COURT_WALL.seat.ends), heads: 'none', rails: 0 },
    wall: {
      ...{ high: COURT_WALL.high, thick: COURT_WALL.seat.thick, stuff: ['stone', 0xb5a88f, 0.4] },
      cope: { high: 0.07, over: 0.05, stuff: ['stone', 0xc4b79c, 0.35] },
    },
  };

const facing = (x, z, to) => {
  const [dx, dz] = [to[0] - x, to[1] - z],
    long = Math.hypot(dx, dz) || 1;
  return { ax: dz / long, az: -dx / long };
};
const POOL = [-30.5, 38];
const toPool = (x, z) => (Math.abs(x + 30) < 22 && z > 14 && z < 56 ? facing(x, z, POOL) : { ax: 1, az: 0 });

// Whoever sits on a bench at the edge of the terrace has it under their feet, and the bench under all its legs.
const AT_BENCH = { before: 1.1, half: 0.9 }; // metres: the feet at most, and its ends

// the two that face each other in the porch of the Health Centre (south-middle/133)
const HEALTH_PORCH = [{ x: -5.63, z: 82.45, looks: -0.05 }, { x: -5.85, z: 86.45, looks: Math.PI - 0.05 }]; // prettier-ignore

// Before MA two benches stand against the wall in green, in line with the front (south-middle/49, inside/101).
const BUSINESS_FORECOURT = [{ x: 96.15, z: 200.55, looks: Math.PI / 2 - 0.05 }, { x: 96.07, z: 202.5, looks: Math.PI / 2 - 0.05 }]; // prettier-ignore

const SQUARE_BENCHES = readMapLine(POINTS.benches)
  .map(([x, z]) => {
    const isByPool = Math.abs(x + 30) < 14 && z > 20 && z < 56;
    const looks = isByPool ? Math.atan2(POOL[0] - x, POOL[1] - z) : Math.PI / 2;
    return { ...offBrink(level('terrace').points, { x, z, yaw: looks }, AT_BENCH), looks };
  })
  .concat(
    { x: DRUM.x + DRUM.r + 1.07, z: DRUM.z - 1.1, looks: Math.PI - 0.28 },
    HEALTH_PORCH,
    BUSINESS_FORECOURT,
    libraryBenches,
    centerGrounds.benches,
  );

/** The benches: where each stands and `looks`, radians, 0 to the south: to the pool or to the walk before it, and those by the dormitories. */
export const BENCHES = [...SQUARE_BENCHES, ...BENCHES_HERE];
const byBench = ({ x, z, looks }) => ({ kind: 'bench', x, z, ax: -Math.cos(looks), az: Math.sin(looks) }),
  bearingOn = heightAt => groundBearing({ heightAt }); // a step off the edge of a terrace
/** @param {(x: number, z: number) => number} heightAt The ground's height. @returns {object[]} The benches where they stand on it, for who sits there: off a brink that is under their end. */
export const benchesOn = heightAt => {
  const bearing = bearingOn(heightAt);
  return BENCHES.map(bench => {
    const { x, z } = bearing(byBench(bench)) ?? bench;
    return { ...bench, x, z };
  });
};

// how far from the middle of a thing people keep, metres
const KEPT_FROM = { globe: 0.45, roadLamp: 0.45, bowl: 0.45, floodlight: 0.45, planter: 2.1, postBin: 0.6, noticeBoard: 1, pillar: 0.9, bicycles: 1.4, bollard: 0.4, hydrant: 0.5, cabinet: 0.9, crossingSign: 0.45 }; // prettier-ignore
/** What stands on the paving that people walk round: `r` metres about each. */
export const ROUNDED = [
  { x: DRUM.x, z: DRUM.z, r: DRUM.r },
  ...STANDING.flatMap(({ kind, at }) => readMapLine(at).map(([x, z]) => ({ x, z, r: KEPT_FROM[kind] }))),
  { x: STATUE.x, z: STATUE.z, r: 2.4 },
  ...ROUNDED_HERE,
  ...GREEN_ROUNDED,
];

/**
 * Builds all that stands.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 * @param {(x: number, z: number) => number} [bareAt=groundAt] The same without the rims of the paving, for what stands clear of them: far sooner told.
 * @returns {{ lamps: object[], junctions: object[], solids: object[] }} `lamps` as `lightStreets` takes them, `solids` as `addHouses` does.
 */
export function buildThings(faces, groundAt, bareAt = groundAt) {
  // Everything goes through these two: a foot of whatever is told here stands on the ground under it, or the thing goes to the nearest place that bears it.
  const bearing = bearingOn(groundAt),
    plant = ({ y: _told, ...row }) => standFitting(faces, row, { heightAt: groundAt }),
    stand = row => plant(bearing(row) ?? row);
  const lamps = [...avenueLamps(bareAt), ...[...centerGrounds.lamps, ...wayLamps].map(lamp => ({ ...lamp, view: OPEN_SKY }))].map(
      ({ y: _told, ...lamp }) => stand(lamp),
    ),
    junctions = junctionPosts(groundAt),
    solids = buildStops(faces, groundAt);
  solids.push(...tendLibraryBed(faces, groundAt), ...buildGates(faces, groundAt, plant), ...buildSideDrives(plant));
  for (const wall of LOW_WALLS) solids.push(...buildIronFence(faces, { ...wall, line: readMapLine(wall.line), heightAt: groundAt }).solids);
  solids.push(...buildIronFence(faces, { ...COURT_SEAT, heightAt: groundAt }).solids);
  buildBankFacing(faces, { ...bankFacing, heightAt: groundAt });
  for (const wall of parapets) solids.push(...buildIronFence(faces, { ...wall, heightAt: groundAt }).solids);
  for (const { x, y, z, up, ...post } of [...lamps, ...[...junctions, gateWarning(groundAt)].map(plant)]) {
    solids.push({
      points: roundOutline(x, z, post.twin ? 0.11 : post.kind === 'lightMast' ? 0.25 : 0.06),
      y0: y - 0.2,
      y1: y + (up ?? 2.4),
    });
  }
  let count = 0;
  const pickOf = () => (++count * 0.618) % 1;
  for (const { kind, at, to, way, solid, ...words } of STANDING)
    for (const [x, z] of readMapLine(at)) {
      const row = { ...words, kind, x, z, pick: pickOf(), ...(Array.isArray(to) ? facing(x, z, to) : toPool(x, z)), ...(kind === 'planter' && { ax: 1, az: 0 }), ...(way && { ax: way[0], az: way[1] }) }, // prettier-ignore
        { y } = stand(row);
      if (kind === 'roadLamp') lamps.push({ ...row, y });
      if (kind === 'globe' || kind === 'bowl') lamps.push({ kind: 'lantern', x, y, z, ax: 1, az: 0 });
      if (!solid) continue;
      const [wide, deep, high] = solid;
      solids.push({ points: [[x - wide, z - deep], [x - wide, z + deep], [x + wide, z + deep], [x + wide, z - deep]], y0: y - 1, y1: y + high }); // prettier-ignore
    }
  stand(FORECOURT_RACK);
  solids.push(...buildWayRails(faces, groundAt), ...guardRail(faces, { ...GUARD_RAIL, heightAt: groundAt }).solids);
  solids.push(...buildIronFence(faces, { ...BRINK_RAIL, heightAt: groundAt }).solids);
  solids.push(
    ...buildRoofs(
      faces,
      [
        ...SUN_ROOFS.map(carportRoof),
        ...WHITE_HALLS.map(hall => hallOnOutline(hall, { high: 6.2, eaves: 3.6, arches: 4, colour: 0xeceae4, solidHeight: 5 })),
      ],
      groundAt,
    ),
    ...buildStorageTanks(faces, TANKS, groundAt),
  );
  for (const { points, y } of sunRoofed(groundAt)) sunFields(faces, { points, y });
  for (const { rows, ...side } of COURT_PANELS)
    buildFitting(faces, {
      ...side,
      kind: 'slopePanels',
      y: 0.93,
      pick: 0.5,
      rows: rows.map(([along, up, count]) => ({ along, up, count })),
    });
  for (const boom of BOOMS) solids.push(...boomSolids(stand({ ...boom, kind: 'boom', pick: pickOf() })));
  for (const { x, y, z, yaw } of STAIR_DOORS) lamps.push({ kind: 'lantern', x: x + Math.sin(yaw), y, z: z + Math.cos(yaw), ax: 1, az: 0 });
  const dorms = buildDormThings(faces, groundAt, stand);
  lamps.push(...dorms.lamps);
  solids.push(...dorms.solids);
  for (const bench of SQUARE_BENCHES) stand({ ...byBench(bench), pick: 0.4 });
  lamps.push(...buildGreenThings(faces, groundAt));
  for (const stone of ISLAND_STONES) {
    const solid = layStone(faces, { ...stone, heightAt: groundAt });
    if (solid) solids.push(solid);
  }
  return { lamps, junctions, solids };
}

const patch = (x, z, wide, deep, colour, y, surface = 'setts') => ({
  ...{ surface, colour, y: y + 0.002, wear: 0.6, seed: 9, group: 'paving' },
  points: [[x - wide / 2, z - deep / 2], [x - wide / 2, z + deep / 2], [x + wide / 2, z + deep / 2], [x + wide / 2, z - deep / 2]], // prettier-ignore
});

/** @returns {object[]} What lies flush in the paving, as areas: drains, covers, stones laid anew after a pipe was mended, the open ground at a tree's foot. */
export function thingsInPaving() {
  const [square, terrace, walk] = ['square', 'terrace', 'walk'].map(name => level(name).y);
  return [
    ...COURT_BORDERS,
    // Paving runs behind the round bed, separating it from the long strip of junipers.
    { ...PANELS, points: readMapLine('-26,280 -16,280 -16,286.8 -26,286.8') },
    {
      ...EARTH,
      points: roundOutline(DRUM.x, DRUM.z, DRUM.r),
      rise: 0.54,
      edge: { width: 0.14, rise: 0.065, surface: 'concrete', colour: 0xc0b9a9, wear: 0.32 },
    },
    patch(-41.6, 21.3, 2.2, 1.4, 0x86807a, square),
    patch(-22.3, 18.2, 1.3, 1.9, 0xaea396, square),
    patch(-35.4, 16.2, 0.9, 0.9, 0x7d7a76, square, 'asphalt'),
    patch(-47.4, 40.2, 1.2, 3.4, 0x8d857b, square),
    patch(-33.6, 60.2, 3.1, 0.8, 0x8f8a84, terrace),
    ...slotDrain(readMapLine('-52.9,26.6 -46,27 -45.9,27'), { y: square + 0.002 }),
    ...slotDrain(readMapLine('-53.4,56.7 -12.6,57.2'), { y: terrace, transverse: true, width: 0.4 }),
    ...WALK_DRAINS.flatMap(line => slotDrain(readMapLine(line), WALK_COVER)),
    ...readMapLine(WALK_POSTS).map(([x, z]) => ({
      ...WALK_FOOT.finish,
      points: rectangleCorners(x, z, WALK_FOOT.side, WALK_FOOT.side, 0),
    })),
    // The channel has open water down the middle. A single cast cover sits beyond its head (108).
    ...slotDrain(readMapLine('-33.64,92.4 -32.96,92.43'), { y: walk, transverse: true, width: 0.72 }),
    ...slotDrain(readMapLine('-17.35,121.8 -16.4,142.3'), { width: 0.23 }),
    ...ironCover(-39.7, 18.1, { y: square + 0.003 }),
    ...ironCover(-18.6, 22.8, { y: square + 0.003, round: 0.3 }),
    ...ironCover(-26.2, 17.2, { y: square + 0.003, square: true, round: 0.22, turn: 0.05 }),
    ...ironCover(-27.4, 61.4, { y: terrace + 0.003 }),
    ...readMapLine(COPPERS).map(([x, z]) => ({
      ...{ ...EARTH, points: roundOutline(x, z, 0.95), y: terrace + 0.01 },
      edge: { width: 0.18, rise: 0.05, surface: 'granite', colour: 0x8d8c88 },
    })),
    ...RAISED_BEDS.map(({ points, top, colour = 0xa9a59c }) => ({
      ...{ ...EARTH, points, y: level('science').y + top - 0.07 },
      edge: { width: COPING, rise: 0.07, surface: 'stone', colour, wear: 0.35 },
    })),
  ];
}

/**
 * The beds of flowers at the maples' feet before the dormitories, round the bowl of the fountain and along the sports hall stair, the lavender borders of the west steps and the roses
 * against the cream wall.
 * @param {(x: number, z: number) => number} groundAt How high the land lies, metres.
 * @returns {object[]} As `flowerBed` takes them.
 */
export const flowersAt = groundAt => [
  ...readMapLine(COPPERS).map(([x, z], i) => ({ points: roundOutline(x, z, 0.9), hollow: { x, z, r: 0.24 }, groundAt, seed: i + 1 })),
  ...flowersHere(groundAt),
  ...BOWL_FLOWERS.map(({ ends, blossoms }, i) => ({
    ...{ points: bedOf(ends, COPING + 0.05), blossoms, groundAt, seed: i + 9 },
    ...{ apart: 0.18, high: 0.27, head: 0.037, each: 4, layers: 3, leaves: 8, slim: 0.17 },
  })),
  {
    ...{ points: bedOf(COURT_WALL.bed.ends, COPING + 0.05, COURT_BED), blossoms: RED_LEAVES, groundAt, seed: 14 },
    ...{ apart: 0.2, high: 0.36, head: 0.04, each: 4, layers: 3, leaves: 8, slim: 0.17 },
  },
  ...['-183.55,183.38 -183.35,182.25 -180.4,182.6 -180.5,183.42', '-186.1,192.5 -182.5,191.5 -181.9,192.5 -185.3,193.9'].map((line, i) => ({
    points: readMapLine(line),
    groundAt,
    seed: 17 + i,
    high: 0.47,
    apart: 0.21,
    head: 0.029,
    leaf: 0x738158,
    blossoms: [0x9381a4, 0xb09db8, 0x796882],
  })),
  ...readMapLine('-175.55,176.1 -175.3,178.4 -175,180.6').map(([x, z], i) => ({
    points: roundOutline(x, z, 0.45),
    groundAt,
    seed: 21 + i,
    high: 0.86,
    apart: 0.24,
    each: 2,
    head: 0.046,
    blossoms: [0xb83a46, 0xe09589],
  })),
  ...COURT_FLOWERS.map(bed => ({ ...bed, groundAt })),
];

/** @returns {object} What lies on the paving, as `strewPaving` takes it: leaves under the maples and along the pool's rim, gum and ends where people sit and wait, stains. */
export function strewnThere() {
  const near = (list, reach, dark) => readMapLine(list).map(([x, z]) => ({ x, z, reach, dark })),
    [square, terrace, walk] = ['square', 'terrace', 'walk'].map(name => level(name).points),
    benches = readMapLine(POINTS.benches).filter(([x, z]) => x > -54 && x < -8 && z > 12 && z < 95);
  return {
    leaves: [
      ...readMapLine(COPPERS).map(([x, z]) => ({ x, z, reach: 6.5, count: 130, colours: REDS })),
      ...readMapLine('-40.8,72 -41,88 -24,71 -23.6,89').map(([x, z]) => ({ x, z, reach: 6, count: 90, colours: REDS })),
      { x: -48, z: 20, reach: 9, count: 60, colours: BROWNS, shape: 'oval', long: 0.07 },
      { x: -14, z: 28, reach: 10, count: 70, colours: BROWNS },
    ],
    kerbs: [
      { line: readMapLine(WATERS.square), each: 2.2, reach: 0.7, colours: [...REDS, ...BROWNS] },
      { line: readMapLine('-32.2,25.7 -28.4,25.7'), each: 5, reach: 0.3, colours: REDS },
      { line: readMapLine('-53.2,12 -52.2,51.4'), each: 1.4, reach: 0.6, colours: BROWNS },
      { line: readMapLine('-54,57 -13,57'), each: 1.2, reach: 0.4, colours: REDS },
    ],
    trodden: [
      { points: square, gum: 0.35, ends: 0.03, papers: 0.0025, stains: 0.035 },
      { points: terrace, gum: 0.3, ends: 0.03, papers: 0.002, stains: 0.035 },
      { points: walk, gum: 0.3, ends: 0.02, stains: 0.04 },
    ],
    stains: [
      ...benches.map(([x, z]) => ({ x, z, reach: 0.9, dark: 0.2 })),
      ...near('-38.4,25.6 -19.4,26.3 -48.2,31.4 -41.2,43.6 -21,43.4 -48.6,45.4', 0.55, 0.4),
      // the way most people take, trodden pale, from the steps in the north to both sides of the pool
      ...[...Array(26).keys()].flatMap(i => {
        const t = i / 25;
        return [-1, 1].map(side => ({
          x: -29.8 + side * (1.5 + 13.5 * t * t),
          z: 12.6 + 15 * t,
          reach: 1.15,
          dark: 0.08,
          colour: 0xd8cdbd,
        }));
      }),
    ],
    seed: 11,
  };
}

/** @returns {object} What floats in the pool, as `strewPaving` takes it: leaves the wind has driven to its rims. */
export const floatingThere = () => ({
  kerbs: [{ line: readMapLine(WATERS.square), each: 3.5, reach: 1.6, colours: [...REDS, ...BROWNS] }],
  leaves: [{ x: -36, z: 34, reach: 7, count: 40, colours: REDS }],
  seed: 5,
});
