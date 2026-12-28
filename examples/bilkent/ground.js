/**
 * The ground of the campus as `createLaidLand` takes it: lawns, woods, roads with their kerbs, car parks, paving, beds and steps, by the map's outlines.
 * @module
 */
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder, readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { BEDS, LAWNS, PARKING, PATHS, POINTS, ROADS, WALLS, WOODS } from './data/map.js';
import { LEVELS, bareLand, gradeCampus } from './levels.js';
import { squareAreas, squareBasins } from './square.js';

const KERB = 0.13, // metres
  ASPHALT = { surface: 'asphalt', rise: -KERB, wear: 0.55, group: 'road' },
  KERBSTONE = { width: 0.18, surface: 'granite', colour: 0x9b978f, wear: 0.4 },
  FOREST = { surface: 'grass', colour: 0x5d6b39, wear: 0.7, seed: 5 },
  LAWN = { surface: 'grass', colour: 0x7f8649, wear: 0.45, seed: 3 },
  BED = {
    surface: 'grass',
    colour: 0x59683a,
    wear: 0.25,
    seed: 2,
    edge: { width: 0.16, rise: 0.09, surface: 'granite', colour: 0xaaa59b, wear: 0.4 },
  },
  PAVERS = { surface: 'flags', colour: 0x9a948b, seed: 2, wear: 0.5, group: 'paving' },
  STONES = {
    sett: { surface: 'setts', colour: 0x8f8b86, seed: 2 },
    concrete: { surface: 'concrete', colour: 0xa29e96 },
    asphalt: { surface: 'asphalt', colour: 0x66676a },
  };

// What lies between the beds from the forecourt of the library to the art faculty: paving, though the map has only the paths over it.
const PRECINCT = readMapLine(
  '-19,-81.5 -2,-83.8 14,-92 27,-101.5 34.5,-104.5 74,-86 98,-75.5 101,-62 94,-60.5 37,-60 40.5,-38 38.8,5 36.5,28 33,33 13,32 12,48 19,55 29.6,57 28,66.5 0,65.4 -4.3,75.5 -5.6,104 -3,112.5 16,113.4 16,118.6 2.2,119 0.4,203.5 -4,206 -5.5,258 11.5,265.5 34,271 33.4,300 26.5,304 2,304.5 -3.5,322 -8,332 -16,342 -23,359 -41,361 -46,346 -44,300 -41.5,268 -35,228 -36.5,201 -34.8,188 -34,170 -46,166 -58.5,157 -66.5,146 -68.6,130.5 -73,125.3 -83,123.4 -81.6,115 -75,102 -59.6,91.5 -55.5,84.5 -54,65.8 -114,63 -114,55.4 -61,53.6 -60.5,45 -63.8,34 -71,25 -74,18 -100,-10.5 -98,-15 -72,8.6 -56,10.3 -55,0 -51.4,-9 -45.5,-15.8 -33.2,-21.6 -31.8,-57 -31,-66.5',
);

const flat = line => line.map(([x, , z]) => [x, z]),
  each = (rows, look) => rows.map(line => ({ ...look, points: readMapLine(line) }));

// White bars over a road at every crossing the map has, square to it.
function zebras() {
  const roads = ROADS.filter(({ isLane }) => !isLane).map(({ line, width }) => ({ width, line: readMapLine(line) }));
  return readMapLine(POINTS.crossings).flatMap(([x, z]) => {
    let best = null;
    for (const { line, width } of roads)
      line.slice(1).forEach(([bx, bz], i) => {
        const [ax, az] = line[i],
          long = Math.hypot(bx - ax, bz - az),
          [ux, uz] = [(bx - ax) / long, (bz - az) / long],
          along = Math.max(0, Math.min(long, (x - ax) * ux + (z - az) * uz)),
          [px, pz] = [ax + ux * along, az + uz * along],
          away = Math.hypot(x - px, z - pz);
        if (away < 2 && (!best || away < best.away)) best = { away, px, pz, ux, uz, half: width / 2 - 0.3 };
      });
    if (!best) return [];
    const { px, pz, ux, uz, half } = best;
    return [{ line: [[px - uz * half, pz + ux * half], [px + uz * half, pz - ux * half]], bars: { long: 3.4, wide: 0.5, gap: 0.5 } }]; // prettier-ignore
  });
}

// A level place before every door that leads out, for the land to come up to it where nothing is told to stand round that side of the house.
const PLACE = { half: 1.8, deep: 2.6, blend: 5 };
/**
 * Whether a door leads on to a bridge or a deck of its own house or straight into the house beside it, and not to the land.
 *
 * @param {object} plan Of `buildings.js`, the door's.
 * @param {number[]} before `[x, z]`, a metre before the door, in the plan's frame.
 * @param {object[]} plans All of them.
 * @returns {boolean}
 */
export function leadsOn(plan, [x, z], plans) {
  const { at, turn = 0, around = {} } = plan,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    place = [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    isOnBridge = ({ at: [ox, oz], turn: turned = 0, around: { bridges = [] } = {} }) => {
      const [c, s, dx, dz] = [Math.cos(turned), Math.sin(turned), place[0] - ox, place[1] - oz],
        [px, pz] = [dx * c - dz * s, dx * s + dz * c];
      return bridges.some(({ from: [ax, az], to: [bx, bz], wide = 2.4 }) => {
        const [ux, uz] = [bx - ax, bz - az],
          share = Math.max(0, Math.min(1, ((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz)));
        return Math.hypot(px - ax - ux * share, pz - az - uz * share) < wide / 2 + 0.6;
      });
    },
    isWithin = other => {
      const [c, s, dx, dz] = [Math.cos(other.turn ?? 0), Math.sin(other.turn ?? 0), place[0] - other.at[0], place[1] - other.at[1]];
      return insidePolygon(other.outline, dx * c - dz * s, dx * s + dz * c);
    };
  return (
    (around.decks ?? []).some(({ outline }) => insidePolygon(outline, x, z)) || plans.some(other => isOnBridge(other) || isWithin(other))
  );
}

function doorPlaces(plan, plans) {
  const { doors, at, y, turn } = readBuilding(plan),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    put = (x, z) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos];
  return doors
    .filter(({ isOuter, barred, b, x, z, nx, nz }) => isOuter && !barred && b === null && !leadsOn(plan, [x + nx, z + nz], plans))
    .map(({ x, z, nx, nz, y: over }) => ({
      points: [
        [-PLACE.half, 0],
        [PLACE.half, 0],
        [PLACE.half, PLACE.deep],
        [-PLACE.half, PLACE.deep],
      ].map(([along, out]) => put(x + nx * out - nz * along, z + nz * out + nx * along)),
      ...{ y: y + over, blend: PLACE.blend },
    }));
}

/**
 * @param {object[]} plans The buildings that are walked into, each with what stands round it as `around`.
 * @returns {object} The options of `createLaidLand`.
 */
export function campusGround(plans) {
  const rounds = plans.map(plan => groundAround(plan, plan.around ?? {})),
    { roads, paths, flights, steps } = gradeCampus(rounds.flatMap(round => round.flights)),
    graded = (rows, spare, blend) => rows.map(({ line, width }) => ({ line, width: width + spare, blend }));
  return {
    ...{ size: 832, cell: 2, bound: 470, heightAt: bareLand },
    base: { surface: 'grass', colour: 0x7d8748, wear: 0.5, seed: 4 },
    grades: [
      ...graded(roads, 1.5, 9),
      ...graded(paths, 0.6, 6),
      ...graded(steps, 0, 3),
      ...LEVELS.map(({ points, y }) => ({ points, y, blend: 3 })),
      ...plans.flatMap(plan => doorPlaces(plan, plans)),
      ...rounds.flatMap(({ grades }) => grades),
    ],
    areas: [
      ...each(WOODS, FOREST),
      ...each(LAWNS, LAWN),
      ...paths.map(({ line, width, surface }) => ({
        ...PAVERS,
        ...STONES[surface],
        line: flat(line),
        width,
        edge: { width: 0.1, colour: 0x8d8981 },
      })),
      ...each(PARKING, { ...ASPHALT, colour: 0x5e5f61, seed: 0, edge: KERBSTONE }),
      ...roads.map(({ line, width, isLane }) => ({
        ...ASPHALT,
        colour: isLane ? 0x5a5b5e : 0x515255,
        seed: isLane ? 0 : 1,
        line: flat(line),
        width,
        edge: KERBSTONE,
      })),
      ...roadMarks(zebras()),
      { ...PAVERS, points: PRECINCT, edge: { width: 0.12, colour: 0x8d8981 } },
      ...each(BEDS, BED),
      ...squareAreas(),
      ...rounds.flatMap(({ areas }) => areas),
    ],
    flights: [...flights, ...rounds.flatMap(round => round.flights)],
    holes: plans.map(groundUnder),
    basins: squareBasins(),
    round: { size: 3328, cell: 16, base: { surface: 'grass', colour: 0x8d8c55, wear: 0.6, seed: 4 }, hem: 5 },
    roads: [...ROADS, ...PATHS.map(row => ({ ...row, isPath: true }))].map(({ name, width, line, isPath }) => ({
      name,
      width,
      line: readMapLine(line),
      isPath,
    })),
    walls: WALLS.map(line => readMapLine(line)),
  };
}
