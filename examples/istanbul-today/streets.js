/**
 * What lies underfoot in Galata today: the banded square round the tower, streets of setts and slabs, stairs, and the hill and the shores beyond.
 * @module
 */
import { pavedSquare, pavedWays } from 'roamwright/geometry/ground/paved-ways.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { stripBeside } from 'roamwright/math/plane/ways.js';
import { GARDEN, NORTH_SHORE, SOUTH_SHORE, SQUARE } from '../galata-ground/map.js';
import { TOWER } from '../galata-ground/tower.js';
import { CAUSEWAY, HEAD_SQUARE, LEVELS, NEAR, QUAY, QUAY_STAIRS, ROADWAY, STAIR_HEADS, byBridge } from './karakoy.js';

const ON_CAUSEWAY = [byBridge(0, 17.4), byBridge(CAUSEWAY.from, 17.4), byBridge(CAUSEWAY.from, -17.4), byBridge(0, -17.4)]; // the roadway there
// its lanes go on from the bridge's
const LANE_LINES = { line: [byBridge(-42, 0), byBridge(0, 0)], y: LEVELS.bridge, wear: 0.6 },
  MARKS = roadMarks([
    { ...LANE_LINES, at: [-13.9, -10.4, -6.9, 6.9, 10.4, 13.9], width: 0.14, dash: [3, 6] },
    { ...LANE_LINES, at: [-3.5, 3.5], width: 0.14 },
  ]);
const SHORE = 16; // metres of paving along the far shores
const LAND = 6144; // metres, the side of all the land there is

const TEA_GARDEN = '28.6,-10.4 28.6,8.4 42,8.4 42,-10.4'; // (estimate)
const PAVED = {
  setts: { make: 'lane' },
  slabs: { make: 'alley' },
  asphalt: { make: 'road' },
  concrete: { make: 'alley', surface: 'concrete', colour: 0x8b8882 },
};
const BROAD = 6.3; // metres from which a street of setts has pavements

function waysOf(streets) {
  const near = ({ line }) => line.some(([x, z]) => x > NEAR.x0 && x < NEAR.x1 && z > NEAR.z0 && z < NEAR.z1);
  return streets.filter(near).map(({ line, width = 5, kind, surface = 'setts' }) => {
    if (kind === 'steps') return { line, width, make: 'steps', rail: { at: width > 3 ? [0.5] : [0] } };
    const isBroad = surface === 'setts' && width > BROAD;
    return { line, width, ...(isBroad ? { make: 'street', pavement: { share: 0.17 } } : PAVED[surface]) };
  });
}

/**
 * The options of the world's land.
 * @param {{ heightAt: (x: number, z: number) => number, shoreAt: (x: number, z: number) => number, map: { streets: object[] } }} ground - The ground both Galatas share, already worked by the water.
 * @returns {object} For `createLaidLand`.
 */
export function layTown({ heightAt, map }) {
  const { areas, flights } = pavedWays({ ways: waysOf(map.streets), heightAt }),
    square = pavedSquare({
      points: readMapLine(SQUARE),
      middle: [TOWER.x, TOWER.z],
      rings: [TOWER.radius + 1.6, 16.5, 25.5],
      rays: 9,
      band: 1.1,
      field: { colour: 0x7e7c78, seed: 1 },
      stone: { colour: 0x8a5042 },
    }),
    // to the left of who walks along it lies the land
    shore = line => ({ points: stripBeside(readMapLine(line), -SHORE), y: LEVELS.quay, surface: 'quay', colour: 0x8f8b82 });

  return {
    ...{ heightAt, flights: [...flights, ...QUAY_STAIRS], rect: NEAR },
    areas: [
      { points: QUAY, y: LEVELS.quay, surface: 'quay', colour: 0x8f8b82 },
      {
        points: HEAD_SQUARE,
        rise: 0.15,
        group: 'head',
        surface: 'flags',
        colour: 0x8a867d,
        edge: { width: 0.35, rise: 0.12, surface: 'granite', colour: 0x8c8a85 },
      },
      ...areas,
      { points: CAUSEWAY.outline, y: LEVELS.bridge + 0.15, group: 'head', surface: 'flags', colour: 0x8a867d },
      ...STAIR_HEADS,
      { points: ROADWAY, group: 'road', surface: 'asphalt', colour: 0x4a4b4d, wear: 0.6 },
      { points: ON_CAUSEWAY, y: LEVELS.bridge, group: 'road', surface: 'asphalt', colour: 0x4a4b4d, wear: 0.6 },
      ...MARKS,
      ...square,
      { points: readMapLine(TEA_GARDEN), surface: 'gravel', colour: 0xa09480, edge: { width: 0.2, rise: 0.04 } },
      { points: readMapLine(GARDEN), rise: 0.12, surface: 'grass', colour: 0x66713f, edge: { width: 0.25, rise: 0.16 } },
    ],
    base: { surface: 'concrete', colour: 0x7d7a74, wear: 0.6 },
    round: { size: LAND, cell: 16, base: { surface: 'soil', colour: 0x6f6a5e }, areas: [NORTH_SHORE, SOUTH_SHORE].map(shore) },
    seaLevel: 0,
    roads: map.streets.filter(({ name }) => name).map(({ name, line, width }) => ({ name, line, width })),
  };
}
