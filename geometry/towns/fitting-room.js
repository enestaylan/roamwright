/**
 * How much ground the things of a street take that stand in the way of whoever walks: carts, stands, bicycles, cabinets, machines at a wall. By it people walk round them (`roundPlacesOf`),
 * nobody walks through them (`boxesOf`, which `solidsOfRows` of furnished-ways.js asks for), and a test can tell whether one stands in a door. Worker-safe.
 *
 * ```js
 * import { boxesOf, roundPlacesOf } from 'roamwright/geometry/towns/fitting-room.js';
 *
 * const row = { kind: 'cabinet', x: 4, z: 2, ax: 1, az: 0 };
 * boxesOf(row); // [{ points: [[3.37, 1.75], ...], high: 1.345 }]
 * roundPlacesOf(row); // [{ x: 3.685, z: 2, r: 0.49 }, ...] for the `blocks` of a crowd
 * ```
 *
 * @level whole
 * @need people who walk round the carts, stands, bicycles and cabinets of a street
 * @module
 */
import { cabinetSize } from './service-things.js';
import { planClubStand } from './club-stand.js';
import { bicycleStands } from './parked-cycles.js';
import { RECYCLED } from './kind-things.js';

const POST = 0.2, // half the ground of a post with its foot
  STAND = 0.85, // metres across a bicycle with its hoop
  WHEEL = 0.9; // from the hoop to either end of the bicycle

const known =
  (wide, before, behind, high) =>
  ({ size = [] }) => ({
    wide: size[0] ?? wide,
    before: size[1] ? size[1] / 2 : before,
    behind: size[1] ? size[1] / 2 : behind,
    high: size[2] ?? high,
  });

// From its place: how wide, how far to the front and to the back, how high, metres.
const ROOM = {
  cart: known(1.9, 0.5, 0.5, 2),
  featherFlag: () => ({ wide: 0.8, before: 0.4, behind: 0.4, high: 3 }),
  postNotice: () => ({ wide: 0.4, before: POST, behind: POST, high: 1.6 }),
  bicycles: row => {
    const hoops = bicycleStands(row);
    return hoops.length ? { wide: hoops.at(-1) - hoops[0] + STAND, before: WHEEL, behind: WHEEL, high: 1 } : null;
  },
  bicycle: () => ({ wide: 1.6, before: 0.3, behind: 0.3, high: 1 }),
  kickScooters: ({ count = 3 }) => ({ wide: count * 0.56, before: 0.6, behind: 0.6, high: 1.1 }),
  scooters: ({ count = 2 }) => ({ wide: count * 0.75, before: 0.9, behind: 0.9, high: 1.1 }),
  hydrant: () => ({ wide: 0.4, before: POST, behind: POST, high: 0.7 }),
  cabinet: row => {
    const { wide, deep, high } = cabinetSize(row);
    return { wide, before: deep / 2, behind: deep / 2, high };
  },
  transformer: known(3.8, 1.5, 1.5, 2.65),
  binCage: known(2.2, 0.75, 0.75, 1.75),
  skip: known(2.5, 0.8, 0.8, 1.3),
  recyclingPoint: ({ bins = RECYCLED, each = 0.62 }) => ({ wide: bins.length * each + 0.14, before: 0.38, behind: 0.38, high: 1.35 }),
  animalHut: () => ({ wide: 0.85, before: 0.65, behind: 0.35, high: 0.65 }),
  ashPost: () => ({ wide: 0.3, before: 0.15, behind: 0.15, high: 1 }),
  chargingPost: () => ({ wide: 0.5, before: POST, behind: POST, high: 1.55 }),
  // their backs are at the wall
  cashMachine: ({ letIn }) => ({ wide: letIn ? 0.72 : 0.95, before: letIn ? 0.2 : 0.75, behind: 0, high: 2.1 }),
  returnBox: () => ({ wide: 0.72, before: 0.72, behind: 0, high: 1.3 }),
  vendingMachine: () => ({ wide: 0.92, before: 0.83, behind: 0, high: 1.8 }),
  parcelLockers: ({ columns = 5 }) => ({ wide: columns * 0.47, before: 0.7, behind: 0, high: 2.3 }),
};

// Metres along a row and out of it, as a place in the world.
const pointOf = ({ x, z, ax = 1, az = 0 }, along, out) => [x + ax * along - az * out, z + az * along + ax * out];

// What of a row stands on the ground, each `[along, out]` of its middle, its breadth and depth and its height.
function partsOf(row) {
  if (row.kind === 'polesBanner')
    return [-1, 1].map(side => ({ at: [side * ((row.long ?? 4) / 2 + 0.32), 0], wide: POST * 2, deep: POST * 2, high: 3 }));
  if (row.kind === 'clubStand') {
    const { tables = 1, size: [long, deep] = [1.6, 0.7] } = row.stand;
    return [{ at: [0, 0], wide: tables * (long + 0.04), deep, high: 0.8 }];
  }
  const room = ROOM[row.kind]?.(row);
  return room ? [{ at: [0, (room.before - room.behind) / 2], wide: room.wide, deep: room.before + room.behind, high: room.high }] : [];
}

/**
 * The ground a row takes as boxes nobody walks through; none for a kind that is no hindrance.
 *
 * @param {object} row As `buildFitting` takes it.
 * @returns {{ points: number[][], high: number }[]} `[x, z]` corners, and metres over the ground.
 */
export const boxesOf = row =>
  partsOf(row).map(({ at: [along, out], wide, deep, high }) => ({
    points: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([su, so]) => pointOf(row, along + (su * wide) / 2, out + (so * deep) / 2)),
    high,
  })); // prettier-ignore

/**
 * The same as round places, for whoever finds their way among them: the `blocks` of `createPlacePeople` and the like. A club's stand keeps its banners and the legs of its tent free as well.
 *
 * A locked rack keeps the corners by its wheels clear while leaving room to reach the lock.
 * @param {object} row As `buildFitting` takes it.
 * @param {number} [free=0.12] Metres kept free about it.
 * @returns {{ x: number, z: number, r: number }[]}
 */
export function roundPlacesOf(row, free = 0.12) {
  if (row.kind === 'clubStand') return planClubStand(row.stand, { ...row, turn: Math.atan2(-(row.az ?? 0), row.ax ?? 1) }).blocks;
  // A circle spanning the full bike either blocks the rider at the lock or lets a walker cut the corner. Cover each wheel separately.
  if (row.kind === 'bicycles' && row.lock) {
    const half = WHEEL / 2;
    return bicycleStands(row).flatMap(along =>
      [-half, half].map(out => {
        const [x, z] = pointOf(row, along, out);
        return { x, z, r: Math.hypot(STAND / 2, half) + free };
      }),
    );
  }
  return partsOf(row).flatMap(({ at: [along, out], wide, deep }) => {
    const count = Math.max(1, Math.ceil(wide / Math.max(1, deep)));
    return Array.from({ length: count }, (_, i) => {
      const [x, z] = pointOf(row, along + ((i + 0.5) / count - 0.5) * wide, out);
      return { x, z, r: Math.hypot(wide / count, deep) * 0.46 + free };
    });
  });
}
