/**
 * Who is about on the plaza, on the green and on the place between the three houses, and on the terrace of the refectory: rows for the campus's people (`campusOutdoors`), its posts and its cats.
 * @module
 */
import { onBench } from 'roamwright/motion/towns/place-spots.js';
import { tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';
import plan, { TERRACE_CHAIRS, TERRACE_DOOR } from '../buildings/marmara.js';
import { BEDS_THERE, CUBES, GREEN, LAWNS_THERE, SEATS, SUNK, TILT } from './layout.js';
import { CAFE_TABLES } from './things.js';

const AT_REST = { chat: 5, phone: 3, read: 2.5, drink: 2, type: 1, eat: 1 },
  AT_TABLE = { chat: 5, drink: 4, eat: 3, phone: 2, type: 1.5, read: 1 },
  AT_LUNCH = { eat: 7, chat: 3, drink: 2, phone: 1 },
  LUNCH = [[10, 0], [11.4, 0.25], [12, 1], [13.6, 1], [14.4, 0.4], [17.2, 0.3], [17.8, 0.7], [19.2, 0.5], [20, 0]], // prettier-ignore
  WARM = [[8.6, 0], [9.6, 0.5], [11.8, 1], [18, 1], [20, 0.5], [22, 0.1]], // prettier-ignore
  TABLE = 0.76, // metres, a table's height
  EACH = 1.15; // metres of a bench for one

/** The lines people take over the paving, where the map has none: along the plaza, up to the library, and over the place between the houses. */
export const GREEN_LINES = [
  { width: 3, line: '2,-79 14,-78.8 27,-78.2 50,-77.2 68,-75.6 86,-74.2 104,-73 119,-72' },
  { width: 2.4, line: '2,-69 17,-69.6 30,-68.2 48.6,-67.8 68,-66.6 86.8,-65.4 104,-64' },
  { width: 1.8, line: '48.6,-67.8 49,-77.2' },
  { width: 1.8, line: '68,-66.6 68,-75.6' },
  { width: 1.8, line: '86.8,-65.4 86,-74.2' },
  { width: 3, line: '27,-78.2 22.6,-86 25,-99' },
  { width: 3, line: '88.4,-216 88.6,-200 88.4,-190 82.4,-186.6 77.6,-179 74.6,-169 80,-161 92,-157.8 107.8,-157.4' },
  { width: 3, line: '88.4,-190 107,-187.4 110.4,-176 109.4,-160 107.8,-157.4 106.6,-144' },
  { width: 2, line: '86.6,-184 86.6,-171 80,-161' },
];

const lawn = (points, count) => ({ count, area: points.map(point => point.map(value => value.toFixed(1)).join()).join(' ') });

/** The lawns people sit on, for `lawns` of a part of the campus: that beside the library, and those of the place between the houses. */
export const GREEN_LAWN = lawn(GREEN, 12),
  PLACE_LAWNS = [...LAWNS_THERE.map((points, i) => lawn(points, [7, 4, 5, 2][i])), lawn(BEDS_THERE[1], 2)];

/**
 * @param {(x: number, z: number) => boolean} isHere The part of the campus they are asked for.
 * @returns {import('roamwright/motion/towns/place-spots.js').Stay[]} The benches without backs, on which one sits to either side; the cubes, one each; the café's tables.
 */
export function greenStays(isHere) {
  const bench = ([x, z, long], yaw, i) => ({
    ...onBench({ x, z, yaw, count: Math.max(2, Math.min(4, Math.floor(long / EACH))), at: AT_REST, minutes: [4, 22], hours: WARM }),
    busy: i % 3 ? 2 : 3,
  });
  return [
    ...SEATS.map(([x, z, turn], i) => bench([x, z, 2.2], (i % 2 ? Math.PI : 0) - turn, i)),
    // the benches on the rims look over their lawn
    ...SUNK.flatMap(({ points, benches }) => {
      const middle = points.reduce((sum, [, z]) => sum + z / points.length, 0);
      return benches.map((row, i) => bench(row, (row[1] < middle ? 0 : Math.PI) - TILT, i));
    }),
    ...CUBES.map(([x, z], i) => ({ spots: [{ x, z, yaw: i * 2.4 }], rest: 'sit', at: AT_REST, minutes: [3, 12], hours: WARM })),
    ...CAFE_TABLES.map(set => ({
      ...{ spots: tableSeats({ ...set, y: 0 }).map(({ x, z, yaw }) => ({ x, z, yaw, table: TABLE })), rest: 'sit' },
      ...{ at: AT_TABLE, minutes: [8, 35], busy: 5, hours: WARM },
    })),
  ].filter(({ spots: [{ x, z }] }) => isHere(x, z));
}

const [ownX, ownZ] = plan.at, // of its plan on the campus
  [doorX, doorZ] = [TERRACE_DOOR[0] + ownX, TERRACE_DOOR[1] + ownZ],
  AISLE = 24.75 + ownX; // between the row under the roof and the one under the parasols

/**
 * Those who eat on the terrace of the refectory.
 * @returns {object} Options of `createPlacePeople`: out of its glass door, along the aisle, to a chair.
 */
export const terracePeople = () => ({
  ways: [
    { width: 1.2, line: [[doorX + 0.6, doorZ], [AISLE, doorZ]] }, // prettier-ignore
    { width: 0.9, line: [[AISLE, doorZ], [AISLE, 3.4 + ownZ]] }, // prettier-ignore
    { width: 0.9, line: [[AISLE, doorZ], [AISLE, -24.6 + ownZ], [AISLE + 0.1, -38.4 + ownZ]] }, // prettier-ignore
  ],
  doors: [-0.45, 0.45].map(aside => ({ x: doorX, z: doorZ + aside, yaw: Math.PI / 2 })),
  // everyone at a table is of one party
  stays: TERRACE_CHAIRS.map(chairs => ({
    ...{ spots: chairs.map(([x, z, yaw]) => ({ x: x + ownX, z: z + ownZ, yaw, table: TABLE })), rest: 'sit' },
    ...{ at: AT_LUNCH, minutes: [9, 28], hours: LUNCH, busy: 2 },
  })),
  blocks: [],
  heightAt: () => plan.y,
  day: { out: LUNCH, stay: 0.92 },
  ...{ count: 34, seed: 71 },
});

/** The gardener who rakes under the young trees, and who sweeps the slabs: for `createPosts`, `[x, z, yaw]` by turns. */
export const GREEN_POSTS = [
  { look: 'gardener', at: { rake: 1 }, minutes: [0.6, 1.6], spots: [[98.4, -178.6, 1.2], [95.2, -176.4, 0.4], [100.6, -174.8, 2.2], [103, -179.2, 3.9]] }, // prettier-ignore
  { look: 'sweeper', at: { sweep: 1 }, minutes: [0.4, 1], spots: [[79.4, -76.4, 1.5], [82, -76.2, 1.7], [84.8, -76, 1.4], [87.6, -75.8, 1.6]] }, // prettier-ignore
].map(post => ({ hours: [[7.4, 0], [7.5, 1], [16.9, 1], [17, 0]], ...post })); // prettier-ignore

/** Birds where people leave crumbs: pigeons on the planks, starlings between the café's tables, crows on the lawns, for `createStandingFlocks`. */
export const GREEN_BIRDS = [
  { x: 58.4, z: -70.6, count: 9, reach: 2.6 },
  { x: 112, z: -70.4, count: 6, reach: 2 },
  { kind: 'starling', x: 86.8, z: -174.9, count: 6, reach: 2.4, startle: 1.6, up: 5, wide: 9 },
  { kind: 'crow', x: 88.6, z: -96.4, count: 3, reach: 3.4, startle: 4, up: 12, wide: 22 },
  { kind: 'crow', x: 98, z: -178.4, count: 2, reach: 2.6, startle: 4, up: 12, wide: 20 },
];

/** Cats: one that lives under the red hedge and comes to the café's tables, one that sleeps on the pale bench by the plaza's lawns. */
export const GREEN_CATS = [
  { kind: 'cat', coat: 0xd89a5c, places: [{ x: 83.6, z: -166.9, yaw: 0.8, rest: 'sit', seconds: 70 }, { x: 80.4, z: -153.2, yaw: 2.1, rest: 'lie', seconds: 220 }] }, // prettier-ignore
  { kind: 'cat', coat: 0xe9e2d6, places: [{ x: 116.7, z: -134.6, yaw: 2.6, rest: 'sit', seconds: 90 }, { x: 113.9, z: -136.9, yaw: 0.9, rest: 'lie', seconds: 200 }] }, // prettier-ignore
  { kind: 'cat', coat: 0x4c4844, places: [{ x: 74, z: -71.4, yaw: 1.4, rest: 'lie', seconds: 260 }, { x: 70.6, z: -75.8, yaw: 0.2, rest: 'sit', seconds: 60 }] }, // prettier-ignore
];
